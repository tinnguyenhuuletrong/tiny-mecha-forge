// swift-tools-version: 5.10
import PackageDescription

// The core of the effects without any graphics: fx.wasm for the web (bun run fx), a static library for everything else.
let package = Package(
    name: "Fx",
    products: [.library(name: "Fx", type: .static, targets: ["Fx"])],
    targets: [.executableTarget(name: "FxWeb", dependencies: ["Fx"]), .target(name: "Fx", swiftSettings: [.enableExperimentalFeature("Extern")])]
)
