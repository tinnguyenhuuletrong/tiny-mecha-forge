// The same lines as motion.wgsl and core.ts. Change all three, or the test says so.

@_extern(c, "expf") func exp(_ x: Float) -> Float
@_extern(c, "sinf") func sin(_ x: Float) -> Float
@_extern(c, "cosf") func cos(_ x: Float) -> Float
@_extern(c, "atan2f") func atan2(_ y: Float, _ x: Float) -> Float
@_extern(c, "cbrtf") func cbrt(_ x: Float) -> Float

typealias Vec = SIMD3<Float>
typealias Turn = SIMD4<Float>
typealias Numbers = UnsafeMutablePointer<Float>

let ticks = 65536.0
let packedCount = 204, recordCount = 16, instanceCount = 16, steps = 32
private let over = 44, sizes = 172

struct Pose {
    var pos = Vec(), scale: Float = 1
    var rot = Turn(0, 0, 0, 1)
}

func hash(_ n: UInt32) -> UInt32 {
    let v = n &* 747_796_405 &+ 2_891_336_453
    let w = ((v >> ((v >> 28) + 4)) ^ v) &* 277_803_737
    return (w >> 22) ^ w
}
func lot(_ seed: UInt32, _ n: UInt32) -> Float { Float(hash(seed &+ n &* 0x9e37_79b9) >> 8) / 16_777_216 }
func mix(_ a: Float, _ b: Float, _ t: Float) -> Float { a + (b - a) * t }
func cross(_ a: Vec, _ b: Vec) -> Vec {
    Vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
}
/// One turn after another: first b, then a.
func times(_ a: Turn, _ b: Turn) -> Turn {
    let v = Vec(a.x, a.y, a.z), w = Vec(b.x, b.y, b.z)
    return Turn(a.w * w + b.w * v + cross(v, w), a.w * b.w - (v * w).sum())
}
func turn(_ q: Turn, _ v: Vec) -> Vec {
    let axis = Vec(q.x, q.y, q.z), t = 2 * cross(axis, v)
    return v + q.w * t + cross(axis, t)
}

/// Thrown, pulled, slowed, swayed: added up in one step for any age. `l` is a packed layer, `round` where on the circle it is born, 0 to 1.
func motion(_ l: Numbers, seed: UInt32, age t: Float, home: Pose, carried: Vec, round: Float) -> (pos: Vec, vel: Vec) {
    let shape = l[16], radius = l[17], whole = l[19] > 0
    let a = round * 2 * Float.pi, u = lot(seed, 7), v = lot(seed, 8)
    let speed = mix(l[2], l[3], lot(seed, 1))
    var born = Vec(), way = Vec(0, 0, 1)
    if shape < 2 {
        let z = 1 - 2 * u, r = max(0, 1 - z * z).squareRoot()
        way = Vec(r * cos(a), r * sin(a), z)
        if shape == 1 { born = way * (radius * (whole ? 1 : cbrt(v))) }
    } else if shape == 2 {
        let z = mix(1, l[18], u), r = max(0, 1 - z * z).squareRoot()
        way = Vec(r * cos(a), r * sin(a), z)
        born = Vec(cos(a), sin(a), 0) * (radius * (whole ? 1 : v.squareRoot()))
    } else if shape == 3 {
        way = Vec(cos(a), sin(a), 0)
        born = way * radius
    } else {
        born = (Vec(round, u, v) - 0.5) * Vec(l[20], l[21], l[22])
    }
    let drag = l[10], kt = drag * t, slow = exp(-kt)
    let glide = kt < 0.02 ? t * (1 - kt / 2) : (1 - slow) / drag
    let fall = kt < 0.02 ? t * t * (1 - kt / 3) / 2 : (t - glide) / drag
    let w = l[23], c = cos(w * t), s = sin(w * t)
    let far = born + way * (speed * glide), fast = way * (speed * slow)
    let place = Vec(far.x * c - far.y * s, far.x * s + far.y * c, far.z)
    let quick = Vec(fast.x * c - fast.y * s - w * place.y, fast.x * s + fast.y * c + w * place.x, fast.z)
    let pull = Vec(l[12], l[13] - l[11], l[14])
    var sway = Vec(), swing = Vec()
    if l[24] > 0 {
        for j in 0..<3 {
            let phase = lot(seed, UInt32(11 + j)) * 2 * Float.pi, speedy = l[25] * (1 + 0.3 * Float(j))
            sway[j] = l[24] * (sin(phase + speedy * t) - sin(phase))
            swing[j] = l[24] * speedy * cos(phase + speedy * t)
        }
    }
    let taken = carried * l[15]
    var pos = home.pos + taken * glide + home.scale * (turn(home.rot, place) + pull * fall + sway)
    var vel = taken * slow + home.scale * (turn(home.rot, quick) + pull * glide + swing)
    if pos.y < l[26] {
        pos.y = l[26]
        vel.y = 0
    }
    return (pos, vel)
}
func lifeOf(_ l: Numbers, _ seed: UInt32) -> Float { mix(l[0], l[1], lot(seed, 0)) }

/// Writes the 16 numbers of one Instance. False: not born yet, or gone.
func look(_ l: Numbers, _ records: Numbers, at: Int, now: Int32, poses: UnsafeMutablePointer<Pose>, to o: Numbers) -> Bool {
    let r = records + at * recordCount
    let seed = r[11].bitPattern, life = lifeOf(l, seed)
    let age = Float(now &- Int32(bitPattern: r[3].bitPattern)) / Float(ticks)
    if age < 0 || age >= life { return false }
    let home =
        l[27] > 0
        ? poses[Int(r[13].bitPattern)]
        : Pose(pos: Vec(r[0], r[1], r[2]), scale: r[12], rot: Turn(r[4], r[5], r[6], r[7]))
    let (pos, vel) = motion(l, seed: seed, age: age, home: home, carried: Vec(r[8], r[9], r[10]), round: r[15])
    let k = age / life, f = k * Float(steps - 1), i = min(steps - 2, Int(f)), part = f - Float(i)
    let tint = lot(seed, 5), curve = l + over + i * 4
    o[3] = home.scale * mix(l[4], l[5], lot(seed, 2)) * mix(l[sizes + i], l[sizes + i + 1], part)
    for j in 0..<3 {
        o[j] = pos[j]
        o[4 + j] = mix(l[28 + j], l[32 + j], tint) * mix(curve[j], curve[4 + j], part) * l[35]
        o[8 + j] = vel[j]
    }
    o[7] = l[31] * mix(curve[3], curve[7], part)
    o[11] = mix(l[6], l[7], lot(seed, 3)) + mix(l[8], l[9], lot(seed, 4)) * age
    o[12] = k
    o[13] = lot(seed, 14)
    o[14] = Float(bitPattern: UInt32(at))
    o[15] = life
    return true
}
