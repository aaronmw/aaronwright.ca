module.exports = {
  plugins: {
    ...(process.env.NODE_ENV === 'development' && {
      [require.resolve('./scripts/dev-tailwind.cjs')]: {},
    }),
    '@tailwindcss/postcss': {},
  },
}
