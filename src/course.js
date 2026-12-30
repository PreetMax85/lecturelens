// The course the deployed app answers from. Its outline comes from the index.

const { scrollPayloads } = require("./qdrant");
const { buildOutline, cachedOutline } = require("./outline");

// Read once: the outline and the quizzes are both made from it.
const loadPayloads = cachedOutline(async () => (await scrollPayloads()).map((point) => point.payload));

async function lessonChunks(module, lesson) {
  return (await loadPayloads())
    .filter((p) => p.module === module && p.lesson === lesson)
    .sort((a, b) => a.start - b.start);
}

async function loadCourse() {
  return {
    title: "Complete Mobile Developer: React Native and Expo",
    starters: [
      "Do I have to pick between Expo and React Native?",
      "My list gets laggy with hundreds of items. What should I use?",
      "Where is Google sign-in set up?",
      "How do I keep data on the phone?",
    ],
    lessons: buildOutline(await loadPayloads()),
  };
}

module.exports = { loadCourse, lessonChunks };
