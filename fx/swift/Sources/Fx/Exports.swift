// The core as plain C functions: numbers and addresses only, so any language can call it. fx/wasm.ts is one that does.

nonisolated(unsafe) private var player: Player?
nonisolated(unsafe) private var out: Numbers?
/// The poses as the shader wants them. Swift itself puts more room between them.
nonisolated(unsafe) private var flat: Numbers?
/// What fx_batch fills: kind, room, head, tail, effect, where the packed layer is, where the records are.
nonisolated(unsafe) private let facts = UnsafeMutablePointer<Int>.allocate(capacity: 7)

/// Room for a file. Write the .fxpack there, then call fx_load.
@_expose(wasm, "fx_room") @_cdecl("fx_room")
public func fxRoom(_ bytes: Int32) -> UnsafeMutableRawPointer { .allocate(byteCount: Int(bytes), alignment: 16) }

/// Reads the file and gives the memory back. `plays`: how many of one effect can be on at once. The answer is the number of batches; -1: no .fxpack file, or a damaged one.
@_expose(wasm, "fx_load") @_cdecl("fx_load")
public func fxLoad(_ file: UnsafeMutableRawPointer, _ bytes: Int32, _ plays: Int32) -> Int32 {
    player = Player(file: file, bytes: Int(bytes), plays: Int(plays))
    file.deallocate()
    guard let player else { return -1 }
    out?.deallocate()
    flat?.deallocate()
    flat = .allocate(capacity: player.slots * 8)
    out = .allocate(capacity: max(1, player.batches.map { $0.room }.max() ?? 1) * instanceCount)
    return Int32(player.batches.count)
}
/// Starts effect number `effect` of the file. `seed` below 0: another look each time. The answer is the number of the play.
@_expose(wasm, "fx_play") @_cdecl("fx_play")
public func fxPlay(
    _ effect: Int32, _ seed: Int32, _ x: Float, _ y: Float, _ z: Float, _ qx: Float, _ qy: Float, _ qz: Float, _ qw: Float, _ scale: Float
) -> Int32 {
    guard let p = player, p.effects.indices.contains(Int(effect)) else { return -1 }
    return player!.play(
        Int(effect), Pose(pos: Vec(x, y, z), scale: scale, rot: Turn(qx, qy, qz, qw)), seed: seed < 0 ? nil : UInt32(seed))
}
/// Where it is now. Nothing happens if it is over.
@_expose(wasm, "fx_move") @_cdecl("fx_move")
public func fxMove(
    _ play: Int32, _ x: Float, _ y: Float, _ z: Float, _ qx: Float, _ qy: Float, _ qz: Float, _ qw: Float, _ scale: Float
) {
    guard let i = player?.live.firstIndex(where: { $0.id == play }) else { return }
    player!.live[i].pose = Pose(pos: Vec(x, y, z), scale: scale, rot: Turn(qx, qy, qz, qw))
}
/// No more births. Those that live end by themselves.
@_expose(wasm, "fx_stop") @_cdecl("fx_stop")
public func fxStop(_ play: Int32) {
    guard let i = player?.live.firstIndex(where: { $0.id == play }) else { return }
    player!.live[i].end = min(player!.live[i].end, player!.now)
}
@_expose(wasm, "fx_step") @_cdecl("fx_step")
public func fxStep(_ seconds: Double) { player?.step(seconds) }

/// 0 to 1: this share of the particles, in layers with many of them. For a low quality.
@_expose(wasm, "fx_share") @_cdecl("fx_share")
public func fxShare(_ share: Float) { player?.share = share }

/// The clock for the shaders.
@_expose(wasm, "fx_ticks") @_cdecl("fx_ticks")
public func fxTicks() -> Int32 { whole(player?.now ?? 0) }

@_expose(wasm, "fx_batch") @_cdecl("fx_batch")
public func fxBatch(_ index: Int32) -> UnsafeMutablePointer<Int> {
    let b = player!.batches[Int(index)]
    let all = [Int(b.kind), b.room, b.head, b.tail, b.effect, Int(bitPattern: b.packed), Int(bitPattern: b.records)]
    for (i, v) in all.enumerated() { facts[i] = v }
    return facts
}
/// Where the plays are, 8 numbers each: pos, scale, rot. For the layers that move with their emitter.
@_expose(wasm, "fx_poses") @_cdecl("fx_poses")
public func fxPoses() -> UnsafeMutablePointer<Float> {
    for i in 0..<player!.slots {
        let p = player!.poses[i], o = flat! + i * 8
        for j in 0..<3 { o[j] = p.pos[j] }
        o[3] = p.scale
        for j in 0..<4 { o[4 + j] = p.rot[j] }
    }
    return flat!
}

@_expose(wasm, "fx_poses_count") @_cdecl("fx_poses_count")
public func fxPosesCount() -> Int32 { Int32(player?.slots ?? 0) }

/// Works out every living particle of a batch here, for engines without compute shaders and for lamps. They are at fx_out.
@_expose(wasm, "fx_instances") @_cdecl("fx_instances")
public func fxInstances(_ index: Int32) -> Int32 {
    let p = player!, b = p.batches[Int(index)], now = whole(p.now)
    var count = 0
    for i in b.tail..<b.head where look(b.packed, b.records, at: i % b.room, now: now, poses: p.poses, to: out! + count * instanceCount) {
        count += 1
    }
    return Int32(count)
}
@_expose(wasm, "fx_out") @_cdecl("fx_out")
public func fxOut() -> UnsafeMutablePointer<Float> { out! }

public func fxLink() {}
