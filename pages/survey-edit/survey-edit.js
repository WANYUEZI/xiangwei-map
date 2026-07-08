// pages/survey-edit/survey-edit.js
const db = require('../../utils/cloud-db.js');

Page({
  data: {
    id: '',
    isEdit: false,
    title: '',
    description: '',
    questions: [],
    saving: false,
    typeLabels: { single: '单选题', multiple: '多选题', text: '文本题' },
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ id: options.id, isEdit: true });
      this.loadSurvey(options.id);
    } else {
      // 默认带一个单选题
      this.setData({
        questions: [this.newQuestion('single')]
      });
    }
  },

  loadSurvey(id) {
    wx.showLoading({ title: '加载中...' });
    db.getById('surveys', id).then(data => {
      wx.hideLoading();
      if (data) {
        this.setData({
          title: data.title || '',
          description: data.description || '',
          questions: data.questions && data.questions.length > 0 ? data.questions : [this.newQuestion('single')]
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('[survey-edit] 加载失败:', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
    });
  },

  newQuestion(type) {
    const q = {
      id: 'q' + Date.now() + Math.floor(Math.random() * 1000),
      type: type,
      title: '',
      required: true
    };
    if (type === 'single' || type === 'multiple') {
      q.options = ['', ''];
    }
    return q;
  },

  // ========== 基本信息输入 ==========

  onTitleInput(e) {
    this.setData({ title: e.detail.value });
  },

  onDescInput(e) {
    this.setData({ description: e.detail.value });
  },

  // ========== 问题操作 ==========

  onQuestionTitleInput(e) {
    const index = e.currentTarget.dataset.index;
    this.setData({ [`questions[${index}].title`]: e.detail.value });
  },

  onTypeChange(e) {
    const index = e.currentTarget.dataset.index;
    const newType = e.detail.value;
    const question = this.data.questions[index];
    const updated = { type: newType };
    if (newType === 'single' || newType === 'multiple') {
      if (!question.options || question.options.length < 2) {
        updated.options = ['', ''];
      }
    }
    this.setData({
      [`questions[${index}].type`]: newType,
      [`questions[${index}].options`]: updated.options || question.options
    });
  },

  onRequiredChange(e) {
    const index = e.currentTarget.dataset.index;
    this.setData({ [`questions[${index}].required`]: e.detail.value });
  },

  onOptionInput(e) {
    const index = e.currentTarget.dataset.index;
    const optIndex = e.currentTarget.dataset.opt;
    this.setData({ [`questions[${index}].options[${optIndex}]`]: e.detail.value });
  },

  addOption(e) {
    const index = e.currentTarget.dataset.index;
    const options = this.data.questions[index].options;
    options.push('');
    this.setData({ [`questions[${index}].options`]: options });
  },

  removeOption(e) {
    const index = e.currentTarget.dataset.index;
    const optIndex = e.currentTarget.dataset.opt;
    const options = this.data.questions[index].options;
    if (options.length <= 2) {
      wx.showToast({ title: '至少保留2个选项', icon: 'none' });
      return;
    }
    options.splice(optIndex, 1);
    this.setData({ [`questions[${index}].options`]: options });
  },

  addQuestion() {
    const questions = this.data.questions;
    questions.push(this.newQuestion('single'));
    this.setData({ questions });
  },

  removeQuestion(e) {
    const index = e.currentTarget.dataset.index;
    if (this.data.questions.length <= 1) {
      wx.showToast({ title: '至少保留1个问题', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '确认删除',
      content: '删除这道问题？',
      success: (res) => {
        if (res.confirm) {
          const questions = this.data.questions;
          questions.splice(index, 1);
          this.setData({ questions });
        }
      }
    });
  },

  // ========== 保存 ==========

  validate() {
    const { title, questions } = this.data;
    if (!title.trim()) {
      wx.showToast({ title: '请填写问卷标题', icon: 'none' });
      return false;
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.title.trim()) {
        wx.showToast({ title: `第${i + 1}题缺少标题`, icon: 'none' });
        return false;
      }
      if (q.type === 'single' || q.type === 'multiple') {
        const validOpts = q.options.filter(o => o.trim());
        if (validOpts.length < 2) {
          wx.showToast({ title: `第${i + 1}题至少2个选项`, icon: 'none' });
          return false;
        }
      }
    }
    return true;
  },

  onSaveTap() {
    if (this.data.saving) return;
    if (!this.validate()) return;

    this.setData({ saving: true });
    wx.showLoading({ title: '保存中...' });

    // 清理空选项
    const cleanQuestions = this.data.questions.map(q => {
      const cleaned = { id: q.id, type: q.type, title: q.title.trim(), required: q.required };
      if (q.type === 'single' || q.type === 'multiple') {
        cleaned.options = q.options.filter(o => o.trim());
      }
      return cleaned;
    });

    const payload = {
      title: this.data.title.trim(),
      description: this.data.description.trim(),
      questions: cleanQuestions,
      status: this.data.isEdit ? undefined : 'draft',
      updateTime: new Date()
    };

    if (!this.data.isEdit) {
      payload.createTime = new Date();
    }

    const done = () => {
      wx.hideLoading();
      this.setData({ saving: false });
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 800);
    };

    const fail = (err) => {
      wx.hideLoading();
      this.setData({ saving: false });
      console.error('[survey-edit] 保存失败:', err);
      wx.showToast({ title: '保存失败', icon: 'none' });
    };

    if (this.data.isEdit) {
      db.update('surveys', this.data.id, payload).then(done).catch(fail);
    } else {
      db.add('surveys', payload).then(id => { this.setData({ id, isEdit: true }); done(); }).catch(fail);
    }
  }
});
