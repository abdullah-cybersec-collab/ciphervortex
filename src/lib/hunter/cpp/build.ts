// Run with bun src/lib/hunter/cpp/build.ts. Requires emcc on PATH.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import * as constants from '../constants';
const root = 'src/lib/hunter/cpp';
let header = '#pragma once\n#include <string>\n#include <vector>\n';
for (const [name, value] of Object.entries(constants)) {
  if (typeof value === 'number') header += `constexpr int ${name} = ${value};\n`;
  else if (typeof value === 'string') header += `const std::string ${name} = ${JSON.stringify(value)};\n`;
  else if (Array.isArray(value)) header += `const std::vector<${typeof value[0] === 'number' ? 'int' : 'std::string'}> ${name} = {${value.map(v => JSON.stringify(v)).join(',')}};\n`;
}
writeFileSync(`${root}/constants.hpp`, header);
mkdirSync('/tmp/hunter-wasm', { recursive: true });
const result = spawnSync('emcc', [`${root}/engine.cpp`, '-std=c++17', '-O2', '-sWASM=1', '-sENVIRONMENT=web', '-sMODULARIZE=1', '-sEXPORT_ES6=1', '-sALLOW_MEMORY_GROWTH=1', '-sDISABLE_EXCEPTION_CATCHING=0', '-sEXPORTED_RUNTIME_METHODS=["ccall"]', '-sEXPORTED_FUNCTIONS=["_hunter_create","_hunter_submit","_hunter_snapshot","_hunter_delete"]', '-o', '/tmp/hunter-wasm/engine.js'], { stdio: 'inherit' });
if (result.status !== 0) process.exit(result.status ?? 1);
mkdirSync('public/wasm', { recursive: true });
copyFileSync('/tmp/hunter-wasm/engine.wasm', 'public/wasm/engine.wasm');
writeFileSync(`${root}/engine.js`, readFileSync('/tmp/hunter-wasm/engine.js'));
