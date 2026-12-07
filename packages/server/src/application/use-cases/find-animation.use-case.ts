import type { AnimationFile, AnimationsRepository } from "../repositories";

// A rendered clip by the name its url ends with: the file, or nothing — the name may be one this server never makes.
export class FindAnimationUseCase {
  constructor(private readonly animations: AnimationsRepository) {}

  execute(name: string): Promise<AnimationFile | null> {
    return this.animations.find(name);
  }
}