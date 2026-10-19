// Vite returns the bundled file's URL for imports ending in ?url.
declare module '*?url' {
  const url: string;
  export default url;
}
