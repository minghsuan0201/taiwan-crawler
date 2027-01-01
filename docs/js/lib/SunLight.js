/**
 * @license
 * Copyright 2010-2026 Three.js Authors
 * SPDX-License-Identifier: MIT
 */
import { Light, Object3D } from 'three';
import { SunLightShadow } from './SunLightShadow.js';
class SunLight extends Light {
constructor( color, intensity ) {
super( color, intensity );
this.isSunLight = true;
this.type = 'SunLight';
this.position.copy( Object3D.DEFAULT_UP );
this.updateMatrix();
this.shadow = new SunLightShadow();
}
dispose() {
super.dispose();
this.shadow.dispose();
}
copy( source, recursive ) {
super.copy( source, recursive );
this.shadow = source.shadow.clone();
return this;
}
toJSON( meta ) {
const data = super.toJSON( meta );
data.object.shadow = this.shadow.toJSON();
return data;
}
}
export { SunLight };