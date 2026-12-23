import { transformPortfolioMarkdown } from './portfolioMarkdown'

export const biographySource = `
I've been creatively solving problems for as long as I can remember. I was even dabbling in architecture as a preschooler, building countless, ever more elaborate dwellings for Muffin, the family cat.

Later, I monopolized the family PC for hours at a time learning (mostly via trial and error) the ins and outs of HTML, CSS, JavaScript, and then PHP and MySQL. Each new technology was like unlocking a new superpower for building even cooler stuff.

I moved on to React, Next.js, Node.js, Tailwind CSS, and more. I've mentored dozens of designers and developers. I also spent a few years back at my alma mater in Toronto, teaching Interaction Design in the **York/Sheridan Joint Program in Design**.

Today, I delight in turning problems and ideas into working software and building tools that help others do the same. I've spent much of my career helping designers and developers work better together. At **FreshBooks**, **Loopio**, and **Informal Systems**, I led the creation, adoption, and support of their respective design systems.

**I'm currently searching for my next opportunity.** If you're looking for someone to lead a design team, shape a product's design direction, or get hands-on with implementation, please [reach out](mailto:aaron@aaronwright.ca)!
`.trim()

export const mosaicAboutCopy = {
  overviewMarkdown: transformPortfolioMarkdown(biographySource),
  detailsMarkdown: transformPortfolioMarkdown(`
## Situations I know well

- A successful product has outgrown the interface and frontend it started with.
- A redesign needs to improve familiar workflows without leaving existing customers behind.
- Different teams keep solving the same interface problems in different ways.
- Repetitive work has become so routine that people have stopped questioning it.

## What I’m like to work with

- I like making ideas tangible early, through sketches, prototypes, or working code.
- I’m comfortable moving between design critique and implementation details.
- I enjoy teaching through real problems and working examples.
- I notice everyday friction and tend to build something about it.

## Where I’m most useful

- Making complex product workflows clearer and easier to navigate.
- Building design systems with the components, documentation, and examples teams need to use them.
- Helping designers and engineers develop their judgment through critique and mentoring.
- Improving how a team works through practical tooling, automation, and AI.
`),
}
