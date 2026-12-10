// Tailwind CSS v4 vía PostCSS: lo usan tanto Turbopack (`next dev`) como
// webpack (`next build --webpack`, necesario para @serwist/next).
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
