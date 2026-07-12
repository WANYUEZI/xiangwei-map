// pages/survey-answer/survey-answer.js
const db = require('../../utils/cloud-db.js');

Page({
  data: {
    surveyId: '',
    survey: null,
    answers: {},    // { questionId: value | [values] }
    loading: true,
    submitting: false,
  },

  onLoad(options) {
    // 检查登录状态
    const loginState = wx.getStorageSync('loginState');
    if (!loginState) {
      wx.showModal({
        title: '需要登录',
        content: '填写问卷需要先登录，是否前往登录？',
        confirmText: '去登录',
        cancelText: '返回',
        success: (res) => {
          if (res.confirm) {
            wx.switchTab({ url: '/pages/profile/profile' });
          } else {
            wx.navigateBack();
          }
        }
      });
      this.setData({ loading: false });
      return;
    }
    // 缓存登录信息，提交时用
    this.loginState = loginState;

    if (options.id) {
      this.setData({ surveyId: options.id });
      this.loadSurvey();
    }
  },

  loadSurvey() {
    db.getById('surveys', this.data.surveyId).then(data => {
      if (data) {
        // 初始化答案
        const answers = {};
        (data.questions || []).forEach(q => {
          if (q.type === 'multiple') {
            answers[q.id] = [];
          } else {
            answers[q.id] = '';
          }
        });
        this.setData({ survey: data, answers: answers, loading: false });
      } else {
        this.setData({ loading: false });
        wx.showToast({ title: '问卷不存在', icon: 'none' });
      }
    }).catch(err => {
      console.error('[survey-answer] 加载失败:', err);
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    });
  },

  // 单选
  onSingleChange(e) {
    const qid = e.currentTarget.dataset.qid;
    this.setData({ [`answers.${qid}`]: e.detail.value });
  },

  // 多选
  onMultipleChange(e) {
    const qid = e.currentTarget.dataset.qid;
    this.setData({ [`answers.${qid}`]: e.detail.value });
  },

  // 文本
  onTextInput(e) {
    const qid = e.currentTarget.dataset.qid;
    this.setData({ [`answers.${qid}`]: e.detail.value });
  },

  validate() {
    const { survey, answers } = this.data;
    if (!survey || !survey.questions) return false;
    for (let i = 0; i < survey.questions.length; i++) {
      const q = survey.questions[i];
      if (!q.required) continue;
      const ans = answers[q.id];
      if (q.type === 'multiple') {
        if (!ans || ans.length === 0) {
          wx.showToast({ title: `第${i + 1}题为必答`, icon: 'none' });
          return false;
        }
      } else {
        if (!ans || !ans.trim()) {
          wx.showToast({ title: `第${i + 1}题为必答`, icon: 'none' });
          return false;
        }
      }
    }
    return true;
  },

  onSubmit() {
    if (this.data.submitting) return;
    if (!this.validate()) return;

    wx.showModal({
      title: '确认提交',
      content: '提交后不可修改，确定提交吗？',
      success: (res) => {
        if (res.confirm) {
          this.doSubmit();
        }
      }
    });
  },

  doSubmit() {
    this.setData({ submitting: true });
    wx.showLoading({ title: '提交中...' });

    const { survey, answers } = this.data;
    const answerList = survey.questions.map(q => ({
      questionId: q.id,
      value: answers[q.id]
    }));

    // 从登录态获取用户信息
    const loginState = this.loginState || {};

    db.add('survey_responses', {
      surveyId: this.data.surveyId,
      surveyTitle: survey.title,
      answers: answerList,
      submitTime: new Date(),
      // 填写者信息
      nickName: loginState.nickName || '乡味游客',
      avatarUrl: loginState.avatarUrl || '',
      isAdmin: loginState.isAdmin || false
    }).then(() => {
      wx.hideLoading();
      this.setData({ submitting: false });
      wx.showToast({ title: '提交成功', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 1000);
    }).catch(err => {
      wx.hideLoading();
      this.setData({ submitting: false });
      console.error('[survey-answer] 提交失败:', err);
      wx.showToast({ title: '提交失败，请重试', icon: 'none' });
    });
  }
});
