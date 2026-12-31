// Reads an .fxpack file, starts effects and writes down the births. The same as Batch and Player in core.ts.

/// The kind in the file that is one sheet: no quality may leave a part of it out.
private let ribbon: Int32 = 7

/// All particles of one layer: a ring of birth records. One batch is one draw call.
struct Batch {
    let effect: Int, kind: Int32
    let packed: Numbers, records: Numbers
    let room: Int
    /// Births so far, and how many of those are gone for good. The live ones are between, modulo `room`.
    var head = 0, tail = 0
    let ends: UnsafeMutablePointer<Double>
    let count: Int, rate: Double, at: Double, long: Double
    /// It is born where a particle of this batch dies. -1: it is not.
    let parent: Int
    /// So many that a low quality may leave some out. Fewer than this is a flash or a ring: without it the effect is gone.
    let many: Bool

    /// `before`: the one born before it in the same play, or -1. The answer is its own place, for the next one.
    mutating func add(birth: Double, seed: UInt32, pose: Pose, carried: Vec, slot: Int, round: Float, before: Int) -> Int {
        let i = head % room, r = records + i * recordCount
        head += 1
        for j in 0..<3 {
            r[j] = pose.pos[j]
            r[8 + j] = carried[j]
        }
        for j in 0..<4 { r[4 + j] = pose.rot[j] }
        r[3] = Float(bitPattern: UInt32(bitPattern: whole(birth)))
        r[11] = Float(bitPattern: seed)
        r[12] = pose.scale
        r[13] = Float(bitPattern: UInt32(slot))
        r[14] = Float(bitPattern: UInt32(before < 0 ? i : before))
        r[15] = round
        ends[i] = birth + Double(lifeOf(packed, seed))
        if head - tail > room { tail = head - room }  // full: the oldest goes
        return i
    }
    mutating func tidy(_ now: Double) {
        while tail < head, ends[tail % room] <= now { tail += 1 }
    }
}
struct Play {
    let id: Int32, effect: Int
    var pose: Pose, was: Pose
    let seed: UInt32, start: Double, slot: Int
    var end: Double
    /// Of each layer: how many are born, and where the last one is in the ring, or -1.
    let born: UnsafeMutablePointer<Int>, last: UnsafeMutablePointer<Int>
    /// The way of the last step, and how long that was.
    var gone: Way?, took = 0.0
}
struct Effect {
    let duration: Double, loop: Bool, first: Int, count: Int
}
/// Time as a whole number that may wrap.
func whole(_ seconds: Double) -> Int32 { Int32(truncatingIfNeeded: Int64((seconds * ticks + 0.5).rounded(.down))) }

struct Player {
    var now = 0.0
    var effects: [Effect] = [], batches: [Batch] = [], live: [Play] = []
    let poses: UnsafeMutablePointer<Pose>, slots: Int
    var count = 0
    /// 0 to 1: this share of the particles, in layers with many of them.
    var share: Float = 1
    /// From when on each slot is free again: its play is over, and so is the last particle that moves with it.
    var free: [Double] = []

    /// Nil: this is no .fxpack file of version 1, or a damaged one.
    init?(file: UnsafeRawPointer, bytes: Int, plays: Int) {
        let words = file.assumingMemoryBound(to: Int32.self)
        guard bytes >= 32, words[0] == 0x3150_5846 else { return nil }  // "FXP1"
        let floats = file.assumingMemoryBound(to: Float.self), size = 8 + packedCount
        let (e, l) = (Int(words[4]), Int(words[5]))
        let (effectCount, layerCount) = (Int(words[1]), Int(words[2]))
        func fits(_ start: Int, _ count: Int, _ each: Int) -> Bool { start >= 8 && count >= 0 && start + count * each <= bytes / 4 }
        guard plays > 0, fits(e, effectCount, 12), fits(l, layerCount, size), fits(Int(words[6]), Int(words[3]), 32) else { return nil }
        for i in 0..<effectCount {
            let o = e + i * 12, first = Int(words[o + 10]), count = Int(words[o + 11]), duration = floats[o + 8]
            guard first >= 0, count >= 0, first + count <= layerCount, duration >= 0, duration > 0 || words[o + 9] == 0 else { return nil }
            for j in 0..<count {
                let o = l + (first + j) * size
                guard 1...1_000_000 ~= Int(words[o + 6]) * plays, words[o + 1] >= 0, Int(words[o + 5]) < j else { return nil }
            }
        }
        slots = plays * 4
        free = .init(repeating: 0, count: slots)
        poses = .allocate(capacity: slots)
        poses.initialize(repeating: Pose(), count: slots)
        for i in 0..<effectCount {
            let o = e + i * 12
            effects.append(
                Effect(duration: Double(floats[o + 8]), loop: words[o + 9] != 0, first: Int(words[o + 10]), count: Int(words[o + 11])))
        }
        for (i, effect) in effects.enumerated() {
            for j in effect.first..<effect.first + effect.count {
                let o = l + j * size, room = Int(words[o + 6]) * plays
                let packed = Numbers.allocate(capacity: packedCount), records = Numbers.allocate(capacity: room * recordCount)
                packed.initialize(from: floats + o + 8, count: packedCount)
                records.initialize(repeating: 0, count: room * recordCount)
                batches.append(
                    Batch(
                        effect: i, kind: words[o], packed: packed, records: records, room: room, ends: .allocate(capacity: room),
                        count: Int(words[o + 1]), rate: Double(floats[o + 2]), at: Double(floats[o + 3]), long: Double(floats[o + 4]),
                        parent: words[o + 5] < 0 ? -1 : effect.first + Int(words[o + 5]), many: words[o + 6] > 8 && words[o] != ribbon))
            }
        }
    }
    mutating func play(_ effect: Int, _ pose: Pose, seed: UInt32?) -> Int32 {
        let e = effects[effect], born = UnsafeMutablePointer<Int>.allocate(capacity: e.count)
        let last = UnsafeMutablePointer<Int>.allocate(capacity: e.count)
        born.initialize(repeating: 0, count: e.count)
        last.initialize(repeating: -1, count: e.count)
        let id = Int32(truncatingIfNeeded: count)
        // The first that is free. If none is, the one that will be soonest.
        var slot = 0
        for i in free.indices where free[i] < free[slot] && free[slot] > now { slot = i }
        free[slot] = .infinity
        live.append(
            Play(
                id: id, effect: effect, pose: pose, was: pose, seed: hash(seed ?? UInt32(truncatingIfNeeded: count)),
                start: now, slot: slot, end: e.loop ? .infinity : now + e.duration, born: born, last: last))
        count += 1
        births(live.count - 1, from: now)  // what comes at 0 is there in the first picture
        return id
    }
    mutating func step(_ dt: Double) {
        guard dt > 0, dt < .infinity else { return }  // a clock that stands still, runs back, or is no number
        let before = now
        now += dt
        for i in live.indices {
            births(i, from: before)
            live[i].was = live[i].pose
            if live[i].end >= now { continue }
            live[i].born.deallocate()
            live[i].last.deallocate()
            let e = effects[live[i].effect]
            free[live[i].slot] = live[i].end + Double((e.first..<e.first + e.count).map { batches[$0].packed[1] }.max() ?? 0)
        }
        live.removeAll { $0.end < now }
        for i in batches.indices { batches[i].tidy(now) }
    }
    /// Each birth has its exact moment and place, also between two pictures.
    private mutating func births(_ index: Int, from before: Double) {
        let p = live[index], e = effects[p.effect], step = now - before
        poses[p.slot] = p.pose
        let arc = Way(p.was, p.pose), way = Rounded(arc, after: step > 0 ? p.gone : nil, longer: Float(step / p.took))
        if step > 0 { (live[index].gone, live[index].took) = (arc, step) }
        for i in 0..<e.count {
            let b = batches[e.first + i]
            if b.parent >= 0 { continue }
            let run = min(now, p.end) - p.start - b.at
            if run < 0 { continue }
            let all =
                b.rate > 0
                ? Int(min(run, b.long) * b.rate) + 1 : (e.loop ? Int(run / e.duration) + 1 : 1) * b.count
            while p.born[i] < all {
                let n = p.born[i], birth = p.start + b.at + (b.rate > 0 ? Double(n) / b.rate : Double(n / b.count) * e.duration)
                let share = step > 0 ? Float(min(1, max(0, (birth - before) / step))) : 1
                let (pose, moved) = way.at(share), carried = step > 0 ? moved / Float(step) : Vec()
                let seed = hash(p.seed &+ UInt32(truncatingIfNeeded: (i + 1) * 7919 + n))
                p.last[i] = bear(e.first + i, birth, seed, pose, carried, p.slot, n, before: p.last[i])
                p.born[i] += 1
            }
        }
    }
    @discardableResult
    private mutating func bear(
        _ index: Int, _ birth: Double, _ seed: UInt32, _ pose: Pose, _ carried: Vec, _ slot: Int, _ n: Int, before: Int
    ) -> Int {
        if share < 1, batches[index].many, lot(seed, 15) >= share { return before }
        let count = max(1, batches[index].count), round = batches[index].packed[42] > 0 ? Float(n % count) / Float(count) : lot(seed, 6)
        let own = batches[index].add(birth: birth, seed: seed, pose: pose, carried: carried, slot: slot, round: round, before: before)
        // Where it dies is known today, so its children are written down today, for later.
        let b = batches[index], e = effects[b.effect]
        for j in e.first..<e.first + e.count where batches[j].parent == index {
            let life = lifeOf(b.packed, seed), end = motion(b.packed, seed: seed, age: life, home: pose, carried: carried, round: round)
            var there = pose
            there.pos = end.pos
            for n in 0..<batches[j].count {
                bear(j, birth + Double(life), hash(seed &+ UInt32(truncatingIfNeeded: (n + 1) * 104_729)), there, end.vel, slot, n, before: -1)
            }
        }
        return own
    }
}
/// The way from one pose to the next. A blade goes round, not straight on: what turns while it moves turns round a hinge.
struct Way {
    let from: Pose, to: Pose, moved: Vec
    var angle: Float = 0, slide: Float = 0, axis = Vec(), arm = Vec(), out = Vec()

    init(_ a: Pose, _ b: Pose) {
        (from, to, moved) = (a, b, b.pos - a.pos)
        let q = times(b.rot, Turn(-a.rot.x, -a.rot.y, -a.rot.z, a.rot.w)), v = Vec(q.x, q.y, q.z)
        let side: Float = q.w < 0 ? -1 : 1, sine = (v * v).sum().squareRoot()
        angle = 2 * atan2(sine, q.w * side)
        if angle < 0.01 { return }
        axis = v * side / sine
        slide = (moved * axis).sum()
        let flat = moved - slide * axis
        arm = (flat + cos(angle / 2) / sin(angle / 2) * cross(axis, flat)) / -2  // from the hinge to a
        out = cross(axis, arm)
    }
    /// `moved` is the speed there: the way it would go in this whole step.
    func at(_ share: Float) -> (Pose, moved: Vec) {
        if angle < 0.01 { return (Pose(pos: from.pos + moved * share, scale: to.scale, rot: to.rot), moved) }
        let t = share * angle, c = cos(t), s = sin(t)
        return (
            Pose(
                pos: from.pos + arm * (c - 1) + out * s + slide * share * axis, scale: to.scale,
                rot: times(Turn(axis * sin(t / 2), cos(t / 2)), from.rot)),
            angle * (out * c - arm * s) + slide * axis
        )
    }
}
/// No corner between two steps: it leaves the way it came, and bends into the new arc. If it is suddenly slow, fast, or somewhere
/// else, the corner stays. `longer`: this step over the last one.
private struct Rounded {
    let arc: Way, last: Way?, longer: Float
    var alike: Float = 0

    init(_ arc: Way, after last: Way?, longer: Float) {
        (self.arc, self.last, self.longer) = (arc, last, longer)
        guard let last else { return }
        let a = last.at(1).moved * longer, b = arc.at(0).moved
        alike = min(1, max(0, (a * b).sum() / max((a * a).sum(), (b * b).sum(), 1e-12)))
    }
    func at(_ t: Float) -> (Pose, moved: Vec) {
        var (pose, moved) = arc.at(t)
        guard let last else { return (pose, moved) }
        let (old, came) = last.at(1 + t * longer), w = alike * (1 - t) * (1 - t) * (1 + 2 * t)
        let side: Float = (pose.rot * old.rot).sum() < 0 ? -1 : 1, rot = pose.rot + (old.rot * side - pose.rot) * w
        pose.pos += (old.pos - pose.pos) * w
        pose.rot = rot / (rot * rot).sum().squareRoot()
        moved += (came * longer - moved) * w
        return (pose, moved)
    }
}
