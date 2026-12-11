import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { lookAtCamera, projectScene } from "@/components/office3d/projection";
import { CAMERA } from "@/components/office3d/layout";

describe("overlay projection", () => {
  it("matches three.js for the home camera, without importing it", () => {
    const w = 1200;
    const h = 600;
    const cam = new THREE.PerspectiveCamera(CAMERA.fov, w / h, 0.05, 80);
    cam.position.set(...CAMERA.position);
    cam.lookAt(...CAMERA.target);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    const viewProj = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const fromThree = projectScene({ eye: CAMERA.position, viewProj: viewProj.elements }, w, h);
    const plain = projectScene(lookAtCamera(CAMERA.position, CAMERA.target, CAMERA.fov, w / h), w, h);
    for (let i = 0; i < plain.stations.length; i++) {
      const a = plain.stations[i];
      const b = fromThree.stations[i];
      expect(a.plate.x).toBeCloseTo(b.plate.x, 3);
      expect(a.plate.y).toBeCloseTo(b.plate.y, 3);
      expect(a.box.w).toBeCloseTo(b.box.w, 3);
      expect(a.depth).toBeCloseTo(b.depth, 5);
    }
    // and both agree with three's own Vector3.project for a desk's plate
    const s = { x: 0, z: 1.7 };
    const v = new THREE.Vector3(s.x, 0.44, s.z + 0.41 + 0.03).project(cam);
    expect(plain.stations[4].plate.x).toBeCloseTo((v.x * 0.5 + 0.5) * w, 3);
    expect(plain.stations[4].plate.y).toBeCloseTo((-v.y * 0.5 + 0.5) * h, 3);
    plain.board.forEach((p, i) => {
      expect(p.x).toBeCloseTo(fromThree.board[i].x, 3);
      expect(p.y).toBeCloseTo(fromThree.board[i].y, 3);
    });
  });
});
