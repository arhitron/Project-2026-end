const API_BASE = '/api';

export const api = {
  // Получить опрос по ссылке
  async getSurvey(linkCode) {
    const response = await fetch(`${API_BASE}/surveys/${linkCode}`);
    return response.json();
  },

  // Отправить ответы одним пакетом
  async submitResponse(surveyId, answers) {
    const response = await fetch(`${API_BASE}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ surveyId, answers })
    });
    return response.json();
  },

  // Создать опрос (для психолога)
  async createSurvey(surveyData) {
    const response = await fetch(`${API_BASE}/surveys`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken()}`
      },
      body: JSON.stringify(surveyData)
    });
    return response.json();
  }
};