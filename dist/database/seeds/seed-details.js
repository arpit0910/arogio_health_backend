"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedersDir = void 0;
exports.loadDetails = loadDetails;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
exports.seedersDir = (0, node_path_1.join)(__dirname, '..', 'seeders');
function loadDetails(file) {
    return JSON.parse((0, node_fs_1.readFileSync)((0, node_path_1.join)(exports.seedersDir, file), 'utf8'));
}
//# sourceMappingURL=seed-details.js.map