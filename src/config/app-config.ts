import packageJson from "../../package.json";

const currentYear = new Date().getFullYear();

export const APP_CONFIG = {
  name: "GhoulHouse OS",
  url: "https://ghoulhouse.app",
  repository: "https://github.com/Jambovisuaalit/ghoulhouse-os-v1",
  version: packageJson.version,
  copyright: `© ${currentYear}, GhoulHouse OS.`,
  meta: {
    title: "GhoulHouse OS",
    description:
      "GhoulHousen sisäinen työtila.",
  },
};
