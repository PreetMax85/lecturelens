// Uploaded courses, held in memory. Every read and search goes through one
// course id, so one course's passages can never answer another's question.
// The id is random and there is no way to list ids: knowing it is what gives
// access.

const crypto = require("crypto");

const MAX_COURSES = 20;

function createCourseStore({ max = MAX_COURSES } = {}) {
  const courses = new Map();

  return {
    create(course) {
      const id = crypto.randomUUID();
      // The oldest finished course makes way for a new one.
      if (courses.size >= max) {
        const oldest = [...courses].find(([, c]) => c.status !== "indexing");
        if (oldest) courses.delete(oldest[0]);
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
