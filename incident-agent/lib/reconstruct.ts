/**
 * Turns a computed trajectory into exportable reconstruction artifacts:
 *  - a standalone Three.js scene (HTML) that an investigator can open directly
 *  - a Blender Python script that builds the same scene with keyframed motion
 *
 * Both are generated FROM the physics so the visual is traceable to the
 * calculation — never a hand-animated guess.
 */

import type { Trajectory } from "./physics";

export interface SceneMeta {
  title: string;
  /** label for the moving object */
  objectLabel: string;
  /** metres per grid square shown on the ground plane */
  gridSize?: number;
}

function fmt(n: number): string {
  return Number(n.toFixed(3)).toString();
}

/** A self-contained Three.js HTML file (no build step, CDN import map). */
export function threeJsScene(traj: Trajectory, meta: SceneMeta): string {
  const pts = traj.points.map((p) => `[${fmt(p[0])},${fmt(p[1])},${fmt(p[2])}]`).join(",");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${meta.title} — incident reconstruction</title>
<style>html,body{margin:0;height:100%;background:#0b1020;color:#e6ecff;font:13px system-ui}#hud{position:fixed;top:10px;left:10px;background:rgba(0,0,0,.5);padding:10px 12px;border-radius:8px}</style>
<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.184.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.184.0/examples/jsm/"}}</script>
</head>
<body>
<div id="hud"><b>${meta.title}</b><br/>${meta.objectLabel} · duration ${fmt(traj.duration)} s · real-world scale (m)</div>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Trajectory generated from physics calculation — units in metres, y is up
const PATH = [${pts}];
const DURATION = ${fmt(traj.duration)};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1020);
const camera = new THREE.PerspectiveCamera(55, innerWidth/innerHeight, 0.1, 2000);
camera.position.set(8, 6, 12);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement); controls.target.set(0,1,0);

scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x202840, 1.1));
const grid = new THREE.GridHelper(40, 40/${meta.gridSize ?? 1}, 0x4060a0, 0x223055); scene.add(grid);
scene.add(new THREE.AxesHelper(3));

// trajectory polyline + uncertainty tube
const curve = new THREE.CatmullRomCurve3(PATH.map(p=>new THREE.Vector3(...p)));
scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(200)), new THREE.LineBasicMaterial({color:0xff7a59})));

// moving object
const obj = new THREE.Mesh(new THREE.SphereGeometry(0.25,24,24), new THREE.MeshStandardMaterial({color:0xffcc33,emissive:0x553300}));
scene.add(obj);

const clock = new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const t = (clock.getElapsedTime() % (DURATION+0.6)) / DURATION;
  obj.position.copy(curve.getPointAt(Math.min(t,1)));
  controls.update(); renderer.render(scene, camera);
}
animate();
addEventListener('resize', ()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
</script>
</body>
</html>`;
}

/** Blender 3.x/4.x Python script: builds ground, path curve and keyframed object. */
export function blenderScript(traj: Trajectory, meta: SceneMeta): string {
  const fps = 24;
  const keyframes = traj.points
    .map((p, i) => {
      const frame = Math.round((i / (traj.points.length - 1)) * traj.duration * fps) + 1;
      return `    (${frame}, (${fmt(p[0])}, ${fmt(p[2])}, ${fmt(p[1])}))`; // Blender Z-up: (x, y=z_world, z=y_up)
    })
    .join(",\n");

  return `# ${meta.title} — incident reconstruction
# Generated from physics calculation. Units: metres. Blender is Z-up, so the
# physics y (up) is mapped to Blender z, and physics z to Blender y.
# Run in Blender: Scripting tab > paste > Run, or: blender --python this.py
import bpy

FPS = ${fps}
DURATION = ${fmt(traj.duration)}
KEYS = [
${keyframes}
]

# --- clean scene ---
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.scene.render.fps = FPS
bpy.context.scene.frame_start = 1
bpy.context.scene.frame_end = max(k[0] for k in KEYS)

# --- ground plane + grid feel ---
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
bpy.context.active_object.name = "Ground"

# --- moving object: ${meta.objectLabel} ---
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.25, location=KEYS[0][1])
obj = bpy.context.active_object
obj.name = "${meta.objectLabel.replace(/"/g, "'")}"

# --- keyframe the trajectory (traceable to the physics) ---
for frame, loc in KEYS:
    obj.location = loc
    obj.keyframe_insert(data_path="location", frame=frame)

# linear interpolation so motion matches constant-acceleration physics samples
if obj.animation_data and obj.animation_data.action:
    for fc in obj.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'LINEAR'

# --- camera + light ---
bpy.ops.object.camera_add(location=(8, -12, 6), rotation=(1.1, 0, 0.6))
bpy.context.scene.camera = bpy.context.active_object
bpy.ops.object.light_add(type='SUN', location=(5, -5, 12))
print("Reconstruction built: ${meta.title}")
`;
}
