import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PGlite } from '@electric-sql/pglite';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/pglite';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApplication } from '../src/bootstrap/configure-application';
import { DatabaseService } from '../src/database/database.service';
import * as schema from '../src/database/schema';

describe('Usernames and Family Tracking', () => {
  let app: NestExpressApplication;
  let database: PGlite;
  let parentToken: string;
  let memberToken: string;

  beforeAll(async () => {
    database = new PGlite();
    for (const name of (await readdir('database/migrations')).filter((f) => f.endsWith('.sql')).sort()) {
      for (const statement of (await readFile(join('database', 'migrations', name), 'utf8')).split(
        '--> statement-breakpoint',
      )) {
        if (statement.trim()) await database.exec(statement);
      }
    }
    const db = drizzle(database, { schema });
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DatabaseService)
      .useValue({ db, ping: async () => {}, onApplicationShutdown: async () => {} })
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApplication(app);
    await app.init();

    const parent = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'family-parent@example.test', password: 'Health1!' })
      .expect(201);
    parentToken = parent.body.accessToken as string;

    const member = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'family-member@example.test', password: 'Health1!' })
      .expect(201);
    memberToken = member.body.accessToken as string;
    expect(parent.body.user.username).toMatch(/^arogio_[a-f0-9]{10}$/);
    expect(member.body.user.username).toMatch(/^arogio_[a-f0-9]{10}$/);
    expect(member.body.user.username).not.toBe(parent.body.user.username);
  });

  afterAll(async () => {
    await app?.close();
    await database?.close();
  });

  it('lets only one account claim a name both saw as available', async () => {
    const server = app.getHttpServer();
    const tokens = [parentToken, memberToken];
    const username = 'family_handle';
    for (const token of tokens) {
      await request(server)
        .get('/api/v1/profile/username-available')
        .query({ username })
        .auth(token, { type: 'bearer' })
        .expect(200, { username, valid: true, available: true });
    }
    const attempts = await Promise.all(tokens.map((token) =>
      request(server).patch('/api/v1/profile/update').auth(token, { type: 'bearer' }).send({ username }),
    ));
    expect(attempts.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(attempts.find((response) => response.status === 409)?.body.error.code).toBe('USERNAME_TAKEN');
  });

  it('renames a username and rejects an unavailable replacement', async () => {
    const server = app.getHttpServer();
    const check1 = await request(server)
      .get('/api/v1/profile/username-available?username=sharma_ji')
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    expect(check1.body).toEqual({ username: 'sharma_ji', valid: true, available: true });

    await request(server)
      .patch('/api/v1/profile/update')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ username: '@Sharma_Ji' })
      .expect(200);

    const checkTaken = await request(server)
      .get('/api/v1/profile/username-available?username=sharma_ji')
      .set('Authorization', `Bearer ${memberToken}`)
      .expect(200);
    expect(checkTaken.body).toEqual({ username: 'sharma_ji', valid: true, available: false });

    await request(server)
      .patch('/api/v1/profile/update')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ username: 'SHARMA_JI' })
      .expect(409)
      .expect(({ body }) => expect(body.error.code).toBe('USERNAME_TAKEN'));

    await request(server)
      .patch('/api/v1/profile/update')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ username: null })
      .expect(400);

    await request(server)
      .patch('/api/v1/profile/update')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ fullName: 'Asha Sharma', username: 'asha_sharma' })
      .expect(200);
  });

  it('creates a family, invites by username, accepts invite, and shares medicine/activity overview', async () => {
    const server = app.getHttpServer();

    const created = await request(server)
      .post('/api/v1/families')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ name: 'Sharma Family', relationLabel: 'Father' })
      .expect(201);
    expect(created.body.family.name).toBe('Sharma Family');
    expect(created.body.family.myRole).toBe('admin');

    await request(server)
      .post('/api/v1/families/invite')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ username: '@asha_sharma', relationLabel: 'Mother' })
      .expect(201);

    const memberMine = await request(server)
      .get('/api/v1/families/mine')
      .set('Authorization', `Bearer ${memberToken}`)
      .expect(200);
    expect(memberMine.body.pendingInvites).toHaveLength(1);
    const inviteId = memberMine.body.pendingInvites[0].memberId as string;

    await request(server)
      .post(`/api/v1/families/invites/${inviteId}/respond`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ action: 'accept' })
      .expect(201);

    const overview = await request(server)
      .get('/api/v1/families/overview')
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    const overviewBody = overview.body as {
      members: { username: string; medicines: { shared: boolean }; activity: { shared: boolean } }[];
    };
    expect(overviewBody.members).toHaveLength(2);
    expect(overviewBody.members.every((m) => m.medicines.shared)).toBe(true);

    // Disable medicine sharing for member and verify privacy enforcement
    await request(server)
      .patch('/api/v1/families/preferences')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ shareMedicines: false })
      .expect(200);

    const updatedOverview = await request(server)
      .get('/api/v1/families/overview')
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    const updatedBody = updatedOverview.body as {
      members: { username: string; medicines: { shared: boolean }; activity: { shared: boolean } }[];
    };
    const asha = updatedBody.members.find((m) => m.username === 'asha_sharma');
    expect(asha?.medicines.shared).toBe(false);
    expect(asha?.activity.shared).toBe(true);

    const digest = await request(server)
      .get('/api/v1/families/weekly-digest')
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(200);
    const digestBody = digest.body as {
      weekStart: string;
      weekEnd: string;
      members: { username: string; medicines: { shared: boolean }; activity: { shared: boolean } }[];
    };
    expect(digestBody.members).toHaveLength(2);
    expect(digestBody.members.find((m) => m.username === 'asha_sharma')?.medicines.shared).toBe(false);

    await request(server)
      .post('/api/v1/families/push-token')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ token: 'ExponentPushToken[test-member-123]', platform: 'android' })
      .expect(201);

    const sosRes = await request(server)
      .post('/api/v1/families/sos')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ latitude: 26.9124, longitude: 75.7873, message: 'Need help urgently' })
      .expect(201);
    expect((sosRes.body as { notifiedCount: number }).notifiedCount).toBe(1);

    const recentSos = await request(server)
      .get('/api/v1/families/sos/recent')
      .set('Authorization', `Bearer ${memberToken}`)
      .expect(200);
    const sosEvents = (recentSos.body as { events: { message: string; latitude: number }[] }).events;
    expect(sosEvents).toHaveLength(1);
    expect(sosEvents[0]?.message).toBe('Need help urgently');

    const memberRes = await request(server)
      .get('/api/v1/profile/view')
      .set('Authorization', `Bearer ${memberToken}`)
      .expect(200);
    const memberId = (memberRes.body as { id: string }).id;
    const nudgeRes = await request(server)
      .post('/api/v1/families/nudge')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ targetUserId: memberId, medicineName: 'Metformin', time: '09:00' })
      .expect(201);
    expect((nudgeRes.body as { sent: boolean }).sent).toBe(true);
  });
});
