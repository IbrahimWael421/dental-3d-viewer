export class ToothHighlight {
  constructor() { this.active = null; }

  select(object) {
    this.clear();
    if (!object?.material) return;
    const source = Array.isArray(object.material) ? object.material : [object.material];
    const clones = source.map((material) => {
      const clone = material.clone();
      if ('emissive' in clone) {
        clone.emissive.set('#5654ff');
        clone.emissiveIntensity = 0.58;
      } else if (clone.color) clone.color.lerp({ r: 0.25, g: 0.22, b: 0.9 }, 0.28);
      return clone;
    });
    this.active = { object, original: object.material, clones };
    object.material = Array.isArray(object.material) ? clones : clones[0];
  }

  clear() {
    if (!this.active) return;
    this.active.object.material = this.active.original;
    this.active.clones.forEach((material) => material.dispose());
    this.active = null;
  }
}
