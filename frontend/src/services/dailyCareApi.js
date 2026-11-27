const API_URL = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";

export async function getCheckIn(userId, date) {
  const response = await fetch(
    `${API_URL}/check-ins/?user_id=${userId}&date=${date}`
  );
  if (!response.ok) {
    throw new Error("Failed to load check-in");
  }
  return await response.json();
}

export async function saveCheckIn(payload) {
  const response = await fetch(`${API_URL}/check-ins/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error("Failed to save check-in");
  }
  return await response.json();
}

export async function getCheckInHistory(userId, limit = 30) {
  const response = await fetch(
    `${API_URL}/check-ins/history/?user_id=${userId}&limit=${limit}`
  );
  if (!response.ok) {
    throw new Error("Failed to load check-in history");
  }
  return await response.json();
}

export async function getDailyExercise(userId, date) {
  const response = await fetch(
    `${API_URL}/exercise/?user_id=${userId}&date=${date}`
  );
  if (!response.ok) {
    throw new Error("Failed to load exercise");
  }
  return await response.json();
}

export async function saveExercise(payload) {
  const response = await fetch(`${API_URL}/exercise/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error("Failed to save exercise");
  }
  return await response.json();
}

export async function updateExercise(recordId, updates) {
  const response = await fetch(`${API_URL}/exercise/${recordId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!response.ok) {
    throw new Error("Failed to update exercise");
  }
  return await response.json();
}

export async function deleteExercise(recordId) {
  const response = await fetch(`${API_URL}/exercise/${recordId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error("Failed to delete exercise");
  }
  return await response.json();
}

export async function getExerciseHistory(userId, limit = 30) {
  const response = await fetch(
    `${API_URL}/exercise/history/?user_id=${userId}&limit=${limit}`
  );
  if (!response.ok) {
    throw new Error("Failed to load exercise history");
  }
  return await response.json();
}

export async function getDailyBloodPressure(userId, date) {
  const response = await fetch(
    `${API_URL}/blood-pressure/?user_id=${userId}&date=${date}`
  );
  if (!response.ok) {
    throw new Error("Failed to load blood pressure");
  }
  return await response.json();
}

export async function saveBloodPressure(payload) {
  const response = await fetch(`${API_URL}/blood-pressure/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error("Failed to save blood pressure");
  }
  return await response.json();
}

export async function updateBloodPressure(recordId, updates) {
  const response = await fetch(`${API_URL}/blood-pressure/${recordId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!response.ok) {
    throw new Error("Failed to update blood pressure");
  }
  return await response.json();
}

export async function deleteBloodPressure(recordId) {
  const response = await fetch(`${API_URL}/blood-pressure/${recordId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error("Failed to delete blood pressure");
  }
  return await response.json();
}

export async function getBloodPressureHistory(userId, limit = 30) {
  const response = await fetch(
    `${API_URL}/blood-pressure/history/?user_id=${userId}&limit=${limit}`
  );
  if (!response.ok) {
    throw new Error("Failed to load blood pressure history");
  }
  return await response.json();
}