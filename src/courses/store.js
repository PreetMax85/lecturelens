// Uploaded courses, held in memory. Every read and search goes through one
// course id, so one course's passages can never answer another's question.
// The id is random and there is no way to list ids: knowing it is what gives
// access.

const crypto = require("crypto");

// Sized for a small server: five courses, and between them three times the
// passages of a twenty hour course.
const MAX_COURSES = 5;
const MAX_CHUNKS = 6000;

function createCourseStore({ max = MAX_COURSES, maxChunks = MAX_CHUNKS } = {}) {
  const courses = new Map();

  return {
    create(course) {
      const id = crypto.randomUUID();
      // The oldest finished courses make way for a new one.
      const held = () => [...courses.values()].reduce((n, c) => n + c.chunks.length, 0);
      for (const [oldId, old] of courses) {
        if (courses.size < max && held() + course.chunks.length <= maxChunks) break;
        if (old.status !== "indexing") courses.delete(oldId);
      }
      courses.set(id, { ...course, id, vectors: [] });
      return courses.get(id);
    },
    get: (id) => courses.get(id) || null,
    delete: (id) => courses.delete(id),

    // Vectors are normalised, so the dot product is the cosine similarity.
    search(id, vector, limit) {
      const course = courses.get(id);
      if (!course) return [];
      return course.vectors
        .map((v, i) => ({
          id: i,
          score: v.reduce((sum, x, d) => sum + x * vector[d], 0),
          payload: course.chunks[i],
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    },
  };
}

module.exports = { createCourseStore };
