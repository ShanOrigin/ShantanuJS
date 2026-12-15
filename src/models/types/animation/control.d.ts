/**
 * Playback direction.
 */
export type PlaybackDirection = "normal" | "alternate";

/**
 * Frame optimization strategy.
 */

/**
 * Animation playback controls.
 *
 * The `duration` specified in the animation configuration represents
 * the duration of one complete playback cycle.
 *
 * - `normal`: One cycle plays from the initial state to the final state.
 * - `alternate`: One cycle plays from the initial state to the final state
 *   and then back to the initial state.
 *
 * `loopCount` specifies how many complete cycles are played.
 * It defaults to `1`.
 */
export type AnimationControls = {
  /**
   * Number of complete playback cycles.
   *
   * Defaults to `1`.
   *
   * For `normal` direction:
   * `loopCount: 1` plays `start → end` once.
   *
   * For `alternate` direction:
   * `loopCount: 1` plays `start → end → start` once.
   */
  loopCount?: number;

  /**
   * Playback direction.
   *
   * `normal`:
   * One cycle plays from the initial state to the final state.
   * The animation finishes at the final state.
   *
   * `alternate`:
   * One cycle plays from the initial state to the final state
   * and then back to the initial state.
   * The animation finishes at the initial state.
   *
   * Defaults to `normal`.
   */
  direction?: PlaybackDirection;
};
