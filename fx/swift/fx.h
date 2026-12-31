// The core of the effects as C functions: the same in fx.wasm and in the native library.
// One world for each program. Not for two threads at once.
#pragma once
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif

/// Room for a file. Write the .fxpack there, then call fx_load.
void *fx_room(int32_t bytes);
/// Reads the file and gives the memory back. `plays`: how many of one effect can be on at once.
/// The answer is the number of batches, one for each layer of each effect; -1: no .fxpack file, or a damaged one.
int32_t fx_load(void *file, int32_t bytes, int32_t plays);

/// Starts effect number `effect` of the file. `seed` below 0: another look each time. The answer is the number of the play.
int32_t fx_play(int32_t effect, int32_t seed, float x, float y, float z, float qx, float qy, float qz, float qw, float scale);
/// Where it is now. Nothing happens if it is over.
void fx_move(int32_t play, float x, float y, float z, float qx, float qy, float qz, float qw, float scale);
/// No more births. Those that live end by themselves.
void fx_stop(int32_t play);
/// Once for each picture, after the moves.
void fx_step(double seconds);
/// 0 to 1: this share of the particles, in layers with many of them. For a low quality.
void fx_share(float share);

/// For the shaders: the clock (View.now), and 8 numbers for each pose (pos 3, scale, rot 4).
int32_t fx_ticks(void);
const float *fx_poses(void);
int32_t fx_poses_count(void);

/// What to draw. intptr_t is 4 bytes in WebAssembly and 8 in a native program.
typedef struct {
    intptr_t kind;  // 0 sprite, 1 trail, 2 light, 3 rock, 4 shard, 5 box
    intptr_t room;  // birth records in the ring
    intptr_t head;  // births so far; [head - 1] is the newest
    intptr_t tail;  // those before are gone for good. Record n is at n % room
    intptr_t effect;
    const float *layer;    // 204 numbers: the constants of this layer
    const float *records;  // room * 16 numbers
} fx_batch_t;
const fx_batch_t *fx_batch(int32_t index);

/// For engines without compute shaders, and for lamps: works out every living particle of a batch. The answer is how many.
/// They are at fx_out, 16 numbers each.
int32_t fx_instances(int32_t index);
const float *fx_out(void);

#ifdef __cplusplus
}
#endif
