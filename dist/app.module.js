"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const diseases_module_1 = require("./modules/diseases/diseases.module");
const doctors_module_1 = require("./modules/doctors/doctors.module");
const hospitals_module_1 = require("./modules/hospitals/hospitals.module");
const health_resources_module_1 = require("./modules/health-resources/health-resources.module");
const medical_departments_module_1 = require("./modules/medical-departments/medical-departments.module");
const care_directory_module_1 = require("./modules/care-directory/care-directory.module");
const meditation_library_module_1 = require("./modules/meditation-library/meditation-library.module");
const administration_module_1 = require("./modules/administration/administration.module");
const home_dashboard_module_1 = require("./modules/home-dashboard/home-dashboard.module");
const jeeva_assistant_module_1 = require("./modules/jeeva-assistant/jeeva-assistant.module");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const core_1 = require("@nestjs/core");
const throttler_1 = require("@nestjs/throttler");
const nestjs_pino_1 = require("nestjs-pino");
const logger_config_1 = require("./common/logging/logger.config");
const environment_schema_1 = require("./configuration/environment.schema");
const database_module_1 = require("./database/database.module");
const system_health_module_1 = require("./modules/system-health/system-health.module");
const authentication_module_1 = require("./modules/authentication/authentication.module");
const user_accounts_module_1 = require("./modules/user-accounts/user-accounts.module");
const system_status_module_1 = require("./modules/system-status/system-status.module");
const personal_wellness_module_1 = require("./modules/personal-wellness/personal-wellness.module");
const families_module_1 = require("./modules/families/families.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({
                isGlobal: true,
                cache: true,
                envFilePath: process.env.NODE_ENV === 'production'
                    ? ['.env.production', '.env']
                    : ['.env.local', '.env'],
                validate: environment_schema_1.validateEnvironment,
            }),
            nestjs_pino_1.LoggerModule.forRootAsync({
                imports: [config_1.ConfigModule],
                inject: [config_1.ConfigService],
                useFactory: logger_config_1.createLoggerConfig,
            }),
            throttler_1.ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
            database_module_1.DatabaseModule,
            medical_departments_module_1.MedicalDepartmentsModule,
            hospitals_module_1.HospitalsModule,
            doctors_module_1.DoctorsModule,
            diseases_module_1.DiseasesModule,
            administration_module_1.AdministrationModule,
            meditation_library_module_1.MeditationLibraryModule,
            health_resources_module_1.HealthResourcesModule,
            care_directory_module_1.CareDirectoryModule,
            home_dashboard_module_1.HomeDashboardModule,
            jeeva_assistant_module_1.JeevaAssistantModule,
            system_health_module_1.SystemHealthModule,
            system_status_module_1.SystemStatusModule,
            authentication_module_1.AuthenticationModule,
            user_accounts_module_1.UserAccountsModule,
            personal_wellness_module_1.PersonalWellnessModule,
            families_module_1.FamiliesModule,
        ],
        providers: [{ provide: core_1.APP_GUARD, useClass: throttler_1.ThrottlerGuard }],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map