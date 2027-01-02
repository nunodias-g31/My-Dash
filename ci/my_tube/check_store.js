'use strict';
// Run the pinned Store's branch-source reader and packer against the staged tree.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const sources = require(path.resolve('.ci/mgu-store/native/mgu-updater/js/sources.js'));

function read(file) {
    return Promise.resolve().then(() => fs.readFileSync(file)).catch((err) => {
        if (err.code === 'ENOENT') err.missing = true;
        throw err;
    });
}
function walk(dir, base = dir) {
    const out = [];
    for (const n of fs.readdirSync(dir).sort()) {
        const p = path.join(dir, n);
        const st = fs.lstatSync(p);
        if (st.isDirectory()) out.push(...walk(p, base));
        else {
            assert(st.isFile(), 'Not a regular file: ' + p);
            out.push({name: path.relative(base, p).split(path.sep).join('/'), data: fs.readFileSync(p), mode: st.mode & 0o777});
        }
    }
    return out;
}
async function main() {
    const catalog = await sources.repoCatalog(read);
    assert.deepStrictEqual(catalog.skipped, []);
    const app = catalog.components.find(c => c.id === 'my_tube');
    const tool = catalog.components.find(c => c.id === 'my-tube-d');
    assert(catalog.components.some(c => c.id === 'my_dash'));
    assert(app && tool);
    assert.deepStrictEqual(app.mguHmi, ['ID7']);
    assert.deepStrictEqual(tool.mguHmi, ['ID7']);
    assert.strictEqual(app.requires['my-tube-d'], tool.version);
    assert.strictEqual(app.script.python, 'apps/my_tube/kit/tools/build.py');
    assert.strictEqual(app.script.sdk, 'oap-sdk');
    assert.strictEqual(app.script.output, 'dist/my_tube@' + app.version + '.tgz');
    assert.strictEqual(app.icon.ref, 'apps/my_tube/icon.png');
    assert(sources.isIcon(await read(app.icon.ref)));
    const packageData = await sources.packComponent(tool, walk(tool.path));
    fs.mkdirSync('.ci/store-roundtrip', {recursive:true});
    const result = '.ci/store-roundtrip/my-tube-d@' + tool.version + '.tgz';
    fs.writeFileSync(result, packageData);
    console.log('Store catalogue and generated tool bundle:', result);
}
main().catch(e => { console.error(e); process.exitCode = 1; });
