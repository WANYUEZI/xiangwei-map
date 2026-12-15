// pages/survey-edit/survey-edit.js
const db = require('../../utils/cloud-db.js');

// 题型与 picker 索引的映射
const TYPE_LIST = ['single', 'multiple', 'text'];

Page({
  data: {
    id: '',
    isEdit: false,
    title: '',
    description: '',
    questions: [],
    saving: false,
    typeLabels: { single: '单选题', multiple: '多选题', text: '文本题' }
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
    db.getById('surveys', id)
      .then((data) => {
        wx.hideLoading();
        if (data) {
          // 兼容旧数据：将字符串数组格式的 options 转换为对象格式
          const questions = (
            data.questions && data.questions.length > 0 ? data.questions : [this.newQuestion('single')]
          ).map((q) => {
            // 修复旧 bug：type 可能被存为数字（0/1/2）而非字符串
            let qType = q.type;
            if (typeof qType === 'number') {
              qType = TYPE_LIST[qType] || 'single';
            }
            const normalized = {
              id: q.id || 'q' + Date.now() + Math.floor(Math.random() * 1000),
              type: qType,
              title: q.title || '',
              required: q.required !== undefined ? q.required : true
            };
            if (normalized.type === 'single' || normalized.type === 'multiple') {
              if (q.options && q.options.length > 0) {
                // 兼容旧格式（字符串数组）和新格式（对象数组）
                normalized.options = q.options.map((opt) => {
                  if (typeof opt === 'string') {
                    return { id: this.genOptId(), text: opt };
                  }
                  return { id: opt.id || this.genOptId(), text: opt.text || '' };
                });
              } else {
                normalized.options = [this.newOption(), this.newOption()];
              }
            }
            return normalized;
          });
          this.setData({
            title: data.title || '',
            description: data.description || '',
            questions: questions
          });
        }
      })
      .catch((err) => {
        wx.hideLoading();
        console.error('[survey-edit] 加载失败:', err);
        wx.showToast({ title: '加载失败', icon: 'none' });
      });
  },

  // 生成唯一选项 ID
  genOptId() {
    return 'opt_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
  },

  newOption() {
    return { id: this.genOptId(), text: '' };
  },

  newQuestion(type) {
    const q = {
      id: 'q' + Date.now() + Math.floor(Math.random() * 1000),
      type: type,
      title: '',
      required: true
    };
    if (type === 'single' || type === 'multiple') {
      q.options = [this.newOption(), this.newOption()];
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
    // picker 返回的是索引（0/1/2），需要映射为类型字符串
    const pickerIndex = e.detail.value;
    const newType = TYPE_LIST[pickerIndex];
    const question = this.data.questions[index];

    const updateData = {
      [`questions[${index}].type`]: newType
    };

    // 切换到单选/多选时，确保有至少2个选项
    if (newType === 'single' || newType === 'multiple') {
      if (!question.options || question.options.length < 2) {
        updateData[`questions[${index}].options`] = [this.newOption(), this.newOption()];
      }
    }

    this.setData(updateData);
  },

  onRequiredChange(e) {
    const index = e.currentTarget.dataset.index;
    this.setData({ [`questions[${index}].required`]: e.detail.value });
  },

  onOptionInput(e) {
    const index = e.currentTarget.dataset.index;
    const optIndex = e.currentTarget.dataset.opt;
    this.setData({ [`questions[${index}].options[${optIndex}].text`]: e.detail.value });
  },

  addOption(e) {
    const index = e.currentTarget.dataset.index;
    // 使用副本避免直接修改 this.data
    const options = this.data.questions[index].options.slice();
    options.push(this.newOption());
    this.setData({ [`questions[${index}].options`]: options });
  },

  removeOption(e) {
    const index = e.currentTarget.dataset.index;
    const optIndex = e.currentTarget.dataset.opt;
    const options = this.data.questions[index].options.slice();
    if (options.length <= 2) {
      wx.showToast({ title: '至少保留2个选项', icon: 'none' });
      return;
    }
    options.splice(optIndex, 1);
    this.setData({ [`questions[${index}].options`]: options });
  },

  addQuestion() {
    const questions = this.data.questions.slice();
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
          const questions = this.data.questions.slice();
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
        const validOpts = q.options.filter((o) => o.text.trim());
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

    // 清理空选项，将对象格式转换回字符串数组（保持数据库格式兼容）
    const cleanQuestions = this.data.questions.map((q) => {
      const cleaned = { id: q.id, type: q.type, title: q.title.trim(), required: q.required };
      if (q.type === 'single' || q.type === 'multiple') {
        cleaned.options = q.options.filter((o) => o.text.trim()).map((o) => o.text.trim());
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
      db.add('surveys', payload)
        .then((id) => {
          this.setData({ id, isEdit: true });
          done();
        })
        .catch(fail);
    }
  }
});
