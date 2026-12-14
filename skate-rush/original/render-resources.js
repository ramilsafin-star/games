// Resources used by imported props and reusable effects live across course changes.
// Everything else on the departing scene is owned by that course or actor.
const shared=new WeakSet();
const registeredModels=new WeakSet();

export function keep(resource) {
  if(resource)shared.add(resource);
  return resource;
}

function visitMaterialTextures(material, visit) {
  for(const entry of Object.values(material))if(entry?.isTexture)visit(entry);
  for(const uniform of Object.values(material.uniforms||{})) {
    const value=uniform?.value;
    if(value?.isTexture)visit(value);
    else if(Array.isArray(value))for(const item of value)if(item?.isTexture)visit(item);
  }
}

export function keepModel(root) {
  if(!root || registeredModels.has(root))return root;
  registeredModels.add(root);
  root.traverse(object=>{
    keep(object.geometry);
    keep(object.skeleton);
    if(object.skeleton?.boneTexture)keep(object.skeleton.boneTexture);
    for(const material of [].concat(object.material||[])){
      if(!material)continue;
      keep(material);
      visitMaterialTextures(material,keep);
    }
  });
  return root;
}

export function disposeCourseScene(scene, renderer) {
  const materials=new Set(),geometries=new Set(),textures=new Set(),skeletons=new Set(),shadows=new Set();
  for(const child of [...scene.children])child.traverse(object=>{
    if(object.geometry&&!shared.has(object.geometry))geometries.add(object.geometry);
    if(object.skeleton&&!shared.has(object.skeleton))skeletons.add(object.skeleton);
    if(object.shadow?.dispose)shadows.add(object.shadow);
    if(object.isInstancedMesh)object.dispose();
    for(const material of [].concat(object.material||[])){
      if(!material||shared.has(material))continue;
      materials.add(material);
      visitMaterialTextures(material,texture=>{if(!shared.has(texture))textures.add(texture);});
    }
  });
  scene.clear();
  scene.environment=null;
  for(const resource of [...shadows,...skeletons,...geometries,...materials,...textures])resource.dispose();
  renderer.renderLists.dispose();
}
