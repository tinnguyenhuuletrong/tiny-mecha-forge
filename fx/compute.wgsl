// Goes after motion.wgsl. Two short jobs for each layer: find the living, then put them in order from far to near.
struct Draw { vertices: u32, instances: atomic<u32>, firstVertex: u32, firstInstance: u32 };
@group(1) @binding(0) var<storage, read_write> living: array<Instance>;
@group(1) @binding(1) var<storage, read_write> order: array<u32>;
@group(1) @binding(2) var<storage, read_write> draw: Draw;

@compute @workgroup_size(64)
fn live(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= view.count) { return; } // the last 64 are not all in use
  let at = (view.first + id.x) % view.room;
  let r = records[at];
  let age = ageOf(r);
  let life = lifeOf(r.seed);
  if (age < 0.0 || age >= life) { return; }
  let n = atomicAdd(&draw.instances, 1u);
  living[n] = look(at, r, age, life);
  order[n] = n;
}

// A bitonic sort inside one workgroup: 2048 pairs are 16 KB, just what every WebGPU device has. One dispatch, no passes over memory.
const MOST = 2048u;
var<workgroup> far: array<f32, MOST>;
var<workgroup> who: array<u32, MOST>;
@compute @workgroup_size(256)
fn sort(@builtin(local_invocation_index) me: u32) {
  let all = atomicLoad(&draw.instances);
  let n = select(0u, all, all <= MOST); // more than fit: they stay as they are
  for (var i = me; i < MOST; i += 256u) {
    far[i] = select(-1e30, dot(living[min(i, n)].pos - view.eye, view.ahead), i < n);
    who[i] = i;
  }
  for (var size = 2u; size <= MOST; size *= 2u) {
    for (var gap = size / 2u; gap > 0u; gap /= 2u) {
      workgroupBarrier();
      for (var j = me; j < MOST / 2u; j += 256u) {
        let a = (j / gap) * gap * 2u + j % gap;
        let b = select(a + gap, a ^ (size - 1u), gap == size / 2u);
        if (far[a] < far[b]) {
          let f = far[a]; far[a] = far[b]; far[b] = f;
          let w = who[a]; who[a] = who[b]; who[b] = w;
        }
      }
    }
  }
  workgroupBarrier();
  for (var i = me; i < n; i += 256u) { order[i] = who[i]; }
}
