// The course the deployed app answers from. Its outline comes from the index.

const { scrollPayloads } = require("./qdrant");
const { buildOutline, cachedOutline } = require("./outline");

const loadLessons = cachedOutline(async () =>
  buildOutline((await scrollPayloads()).map((point) => point.payload))
);

async function loadCourse() {
  return {
    title: "Complete Mobile Developer: React Native and Expo",
    starters: [
      "Do I have to pick between Expo and React Native?",
      "My list gets laggy with hundreds of items. What should I use?",
      "Where is Google sign-in set up?",
      "How do I keep data on the phone?",
    ],
    lessons: await loadLessons(),
  };
}

module.exports = { loadCourse };
