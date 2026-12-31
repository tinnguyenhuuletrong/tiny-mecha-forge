// bun run fx     Builds fx/fx.wasm, the effect core for a game, from fx/swift. Only after a change there: the file is in git.
// It needs Swift 6.4 and its WebAssembly SDK for Embedded Swift: https://www.swift.org/documentation/articles/wasm-getting-started.html
import { $ } from "bun";
import { ROOT, fail } from "./lib.ts";

const sdk = (await $`swift sdk list`.nothrow().quiet().text()).split("\n").find((l) => l.endsWith("_wasm-embedded"));
if (!sdk)
  fail("There is no Swift with a WebAssembly SDK on this computer. Line 2 of tools/fx.ts says where to get both. fx/fx.wasm itself is in git.");
const flags = "-Osize -Xclang-linker -mexec-model=reactor".split(" ").flatMap((f) => ["-Xswiftc", f]),
  build = ["-c", "release", "--package-path", `${ROOT}fx/swift`, "--swift-sdk", sdk!, "--product", "FxWeb", ...flags, "-Xlinker", "--strip-all"];
await $`swift build ${build}`;
const bin = (await $`swift build ${build} --show-bin-path`.text()).trim();
await Bun.write(`${ROOT}fx/fx.wasm`, Bun.file(`${bin}/FxWeb.wasm`));
console.log(`fx/fx.wasm  ${(Bun.file(`${ROOT}fx/fx.wasm`).size / 1024) | 0} KB. Now test it: bun test tools/fx.test.ts`);
