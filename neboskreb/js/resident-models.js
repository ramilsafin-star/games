import * as T from "../vendor/three/three.module.min.js?v=4b295c04";
import { mergeGeometries } from "../vendor/three/BufferGeometryUtils.js?v=4b295c04";

function oval(x, y, z, w, h, d, spin = 0) {
  return new T.SphereGeometry(1, 10, 7).scale(w, h, d).rotateZ(spin).translate(x, y, z);
}
function merge(parts) {
  const geo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return geo;
}

export function residentGeometry() {
  const face = merge([
    oval(0, 0, 0, .35, .37, .31),
    oval(-.325, -.025, -.005, .068, .092, .063),
    oval(.325, -.025, -.005, .068, .092, .063),
    oval(0, -.025, .304, .062, .069, .057),
  ]);
  const silhouette = new T.SphereGeometry(1, 10, 7).scale(.35, .37, .31);
  const hair = [
    // The swept fringe is a little higher on one side and open around the eyebrows.
    merge([
      oval(0, .151, -.09, .352, .291, .278, .08),
      oval(-.157, .255, .102, .228, .128, .215, .47),
      oval(.07, .302, .07, .195, .116, .248, .29),
      oval(.246, .156, .102, .091, .105, .102, -.43),
    ]),
    merge([
      oval(0, .129, -.116, .361, .294, .264),
      oval(-.24, .219, .087, .122, .131, .175, -.42),
      oval(-.083, .291, .10, .161, .149, .204, .12),
      oval(.131, .275, .08, .167, .149, .221, -.21),
      oval(.246, .095, -.026, .116, .168, .17, -.36),
      oval(-.29, .00, -.077, .103, .14, .128, .30),
    ]),
  ];
  const whites = merge([-1, 1].map((s) => oval(s * .123, 0, .288, .076, .071, .039)));
  const pupils = merge([-1, 1].map((s) => oval(s * .121, 0, .323, .037, .054, .021)));
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(-.092, -.102, .286), new T.Vector3(-.046, -.139, .287),
    new T.Vector3(.025, -.147, .289), new T.Vector3(.086, -.112, .286),
  ]);
  const expression = merge([
    new T.TubeGeometry(curve, 8, .013, 5),
    oval(-.123, .134, .270, .08, .019, .025, .14),
    oval(.125, .134, .269, .08, .019, .025, -.11),
  ]);
  const torso = new T.LatheGeometry(
    [[0,-.46],[.23,-.46],[.30,-.38],[.28,-.20],[.29,.21],[.33,.33],[.26,.44],[.15,.49],[0,.49]]
      .map(([r,y]) => new T.Vector2(r,y)), 12,
  );
  const limbs = new T.CapsuleGeometry(.103, .794, 3, 7).translate(0, -.5, 0);
  return { face, silhouette, hair, whites, pupils, expression, torso, limbs };
}
