function stuff() {
  // const material = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0 });
  // const edgesMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00, linewidth: 2 });
  // function createEdges(geometry) {
  //   const edgesGeometry = new THREE.EdgesGeometry(geometry);
  //   return new THREE.LineSegments(edgesGeometry, edgesMaterial);
  // }
  // function createBody(position) {
  //   const geometry = new THREE.BoxGeometry(8, 0, 4);
  //   const mesh = new THREE.Mesh(geometry, material);
  //   const edges = createEdges(geometry);
  //   const group = new THREE.Group();
  //   group.add(mesh);
  //   group.add(edges);
  //   group.position.set(position.x, position.y, position.z);
  //   scene.add(group);
  // }
  // function createArm(length) {
  //   const cylinderGeometry = new THREE.CylinderGeometry(0.5, 0.5, 0, 12);
  //   const cylinder = new createEdges(cylinderGeometry);
  //   const lineGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(length, 0, 0)]);
  //   const line = new THREE.Line(lineGeometry, edgesMaterial);
  //   const group = new THREE.Group();
  //   group.add(cylinder);
  //   group.add(line);
  //   return group;
  // }
  // function createHip(position, opts = { flipX: false }) {
  //   const group = createArm(1);
  //   group.position.set(position.x, position.y, position.z);
  //   group.rotateX(degToRad(90));
  //   group.rotateZ(degToRad(90));
  //   if (opts.flipX) group.scale.x = -1;
  //   scene.add(group);
  // }
  // function createUpperLeg(position) {
  //   const group = createArm(3);
  //   group.position.set(position.x, position.y, position.z);
  //   group.rotateY(degToRad(90));
  //   group.rotateZ(degToRad(-90));
  //   scene.add(group);
  // }
  // function createLowerLeg(position) {
  //   const group = createArm(3);
  //   group.position.set(position.x, position.y, position.z);
  //   group.rotateY(degToRad(90));
  //   group.rotateZ(degToRad(-90));
  //   scene.add(group);
  // }
  // // TODO:
  // // return groups (const hips = [], const upperLegs = []), don't change position / rotation at all
  // // use translate + rotate to position everything based on vars above.
  // // add ForwardKinematics function/class that takes angles and returns new positions for one leg
  // createBody(new THREE.Vector3(0, 0, 0));
  // createHip(new THREE.Vector3(-4, 0, 2)); // Front left
  // createHip(new THREE.Vector3(-4, 0, -2), { flipX: true }); // Front right
  // createHip(new THREE.Vector3(4, 0, 2)); // Back left
  // createHip(new THREE.Vector3(4, 0, -2), { flipX: true }); // Back right
  // createUpperLeg(new THREE.Vector3(-4, 0, 3)); // Front left
  // createUpperLeg(new THREE.Vector3(-4, 0, -3), { flipX: true }); // Front right
  // createUpperLeg(new THREE.Vector3(4, 0, 3)); // Back left
  // createUpperLeg(new THREE.Vector3(4, 0, -3), { flipX: true }); // Back right
  // createLowerLeg(new THREE.Vector3(-4, -3, 3)); // Front left
  // createLowerLeg(new THREE.Vector3(-4, -3, -3), { flipX: true }); // Front right
  // createLowerLeg(new THREE.Vector3(4, -3, 3)); // Back left
  // createLowerLeg(new THREE.Vector3(4, -3, -3), { flipX: true }); // Back right
  // // Adjusting the camera position to look at the model from an angle
  // camera.position.z = 7;
  // camera.position.x = 6;
  // camera.position.y = 5;
}
