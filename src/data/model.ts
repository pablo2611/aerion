import { t } from "../i18n";
export const AERION_MODEL = {
  /** Official Khronos compressed delivery: Draco geometry + KTX2/BasisU textures. */
  url: `${import.meta.env.BASE_URL}models/car/CarConcept.gltf`,
  fallback: `${import.meta.env.BASE_URL}images/aerion-showroom-1280.webp`,
  dracoPath: `${import.meta.env.BASE_URL}decoders/draco/`,
  basisPath: `${import.meta.env.BASE_URL}decoders/basis/`,
  source: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept",
  creator: "Eric Chadwick / Darmstadt Graphics Group GmbH",
  license: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/legalcode",
  optimization: t("Geometría Draco + texturas KTX2/BasisU"),
} as const;

export const MODEL_CREDITS =
  t("Modelo y texturas Car Concept © 2024 Darmstadt Graphics Group GmbH, por Eric Chadwick, con licencia CC BY 4.0. Modificado para AERION en materiales, iluminación y presentación. Los logotipos de Khronos y 3D Commerce no se muestran.");