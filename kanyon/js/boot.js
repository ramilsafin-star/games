import("./main.js?v=banked-flaps-1").catch((error) => {
  document.getElementById("load").textContent =
    "Каньон не открылся. Попробуй браузер с поддержкой WebGL 2.";
  console.error(error);
});
