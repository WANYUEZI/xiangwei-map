// pages/survey-stats/survey-stats.js
const db = require('../../utils/cloud-db.js');

Page({
  data: {
    surveyId: '',
    survey: null,
    responses: [],
    stats: [], // 每题统计结果
    total: 0,
    loading: true
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ surveyId: options.id });
      this.loadData();
    }
  },

  loadData() {
    this.setData({ loading: true });
    Promise.all([
      db.getById('surveys', this.data.surveyId),
      db.query('survey_responses', { where: { surveyId: this.data.surveyId }, orderBy: 'submitTime desc' })
    ])
      .then(([survey, responses]) => {
        const total = (responses || []).length;
        const stats = this.calcStats(survey, responses || []);
        this.setData({
          survey: survey,
          responses: responses || [],
          total: total,
          stats: stats,
          loading: false
        });
      })
      .catch((err) => {
        console.error('[survey-stats] 加载失败:', err);
        this.setData({ loading: false });
        wx.showToast({ title: '加载失败', icon: 'none' });
      });
  },

  calcStats(survey, responses) {
    if (!survey || !survey.questions) return [];
    const typeMap = ['single', 'multiple', 'text'];
    return survey.questions.map((q) => {
      // 修复旧 bug：type 可能被存为数字（0/1/2）而非字符串
      if (typeof q.type === 'number') {
        q.type = typeMap[q.type] || 'single';
      }
      const result = { questionId: q.id, title: q.title, type: q.type, required: q.required, total: responses.length };

      if (q.type === 'single' || q.type === 'multiple') {
        // 统计各选项被选次数
        const counts = {};
        q.options.forEach((opt) => {
          counts[opt] = 0;
        });
        responses.forEach((resp) => {
          const ans = resp.answers.find((a) => a.questionId === q.id);
          if (ans) {
            const vals = Array.isArray(ans.value) ? ans.value : [ans.value];
            vals.forEach((v) => {
              if (counts[v] !== undefined) counts[v]++;
            });
          }
        });
        result.options = q.options.map((opt) => ({
          label: opt,
          count: counts[opt],
          percent: responses.length > 0 ? Math.round((counts[opt] / responses.length) * 100) : 0
        }));
      } else {
        // 文本题：收集所有回答（带填写者昵称）
        result.texts = responses
          .map((resp) => {
            const ans = resp.answers.find((a) => a.questionId === q.id);
            return {
              text: ans ? ans.value || '' : '',
              nickName: resp.nickName || '匿名用户',
              avatarUrl: resp.avatarUrl || '',
              submitTime: this.formatTime(resp.submitTime)
            };
          })
          .filter((item) => item.text.trim());
      }

      return result;
    });
  },

  formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => n.toString().padStart(2, '0');
    return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  onShareAppMessage() {
    return {
      title: this.data.survey ? `${this.data.survey.title} - 统计结果` : '问卷统计',
      path: `/pages/survey-stats/survey-stats?id=${this.data.surveyId}`
    };
  }
});
