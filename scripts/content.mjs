// Static profile identity, social links, and tech stack.
// Featured projects, PR counts, contribution history, and the 3D chess contribution
// board are fetched live from the GitHub GraphQL API by scripts/build.mjs.

export const profile = {
  user: 'GoDn76',
  handle: 'GODN76',
  name: 'GAURAV URMALIYA',
  tagline: 'Java backend engineer building distributed Spring Boot microservices, Redis pipelines, and open-source systems.',

  // One button each. The first is drawn filled in metallic gold, the rest outlined.
  links: [
    { id: 'portfolio', label: 'Portfolio', icon: 'globe', url: 'https://gaurav-port.vercel.app' },
    { id: 'linkedin', label: 'LinkedIn', icon: 'linkedin', url: 'https://www.linkedin.com/in/gaurav-urmaliya/' },
    { id: 'x', label: 'X', icon: 'x', url: 'https://x.com/godn__' },
    { id: 'email', label: 'Email', icon: 'mail', url: 'mailto:godncraft7610tube@gmail.com' },
  ],

  // Two cards that sit side by side. Each item is [label, logo], where logo is a key
  // from scripts/icons.mjs, or omitted for a text-only chip.
  stack: [
    {
      id: 'stack-backend',
      groups: [
        {
          label: 'Languages',
          items: [
            ['Java', 'openjdk'],
            ['Python', 'python'],
            ['JavaScript', 'javascript'],
            ['TypeScript', 'typescript'],
            ['SQL'],
            ['C++', 'cplusplus'],
            ['Rust', 'rust'],
          ],
        },
        {
          label: 'Backend and data',
          items: [
            ['Spring Boot', 'springboot'],
            ['Hibernate', 'hibernate'],
            ['Microservices'],
            ['Redis', 'redis'],
            ['PostgreSQL', 'postgresql'],
            ['MySQL', 'mysql'],
          ],
        },
      ],
    },
    {
      id: 'stack-infra',
      groups: [
        {
          label: 'Cloud and DevOps',
          items: [
            ['Docker', 'docker'],
            ['Eureka Server'],
            ['API Gateway'],
            ['GitHub Actions', 'githubactions'],
            ['Cloudflare R2', 'cloudflare'],
            ['Linux', 'linux'],
          ],
        },
        {
          label: 'Testing and frontend',
          items: [
            ['JUnit 5', 'junit5'],
            ['Maven', 'apachemaven'],
            ['JMeter', 'apachejmeter'],
            ['React', 'react'],
            ['Git', 'git'],
          ],
        },
      ],
    },
  ],
};
