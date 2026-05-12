const DETAIL_CONTENT = {
  "farm-sweet-potato": {
    mode: "farm",
    title: "山地番薯",
    eyebrow: "农产品展示",
    coverTag: "短剧同款",
    coverSummary: "甜度高、粉感足，适合蒸煮和伴手礼礼盒。",
    summary: "来自本地坡地种植区，昼夜温差大，糖化充分，适合做图文介绍、短视频讲解和直播带看。",
    compare: [
      { label: "口感", value: "粉糯偏甜" },
      { label: "适合人群", value: "亲子、游客伴手礼" },
      { label: "推荐做法", value: "蒸煮、炭烤、甜品" }
    ],
    storyPoints: [
      "产地故事：坡地沙壤种植，采收后自然回糖。",
      "图文亮点：可展示切面颜色、蒸煮状态和礼盒包装。",
      "现场玩法：支持游客到展销点试吃、直播间下单和留言评价。"
    ],
    drama: {
      title: "短剧看点",
      desc: "围绕“返乡青年带货番薯礼盒”拍摄 30 秒短剧情节，用人物故事带出产品记忆点。"
    },
    live: {
      title: "直播预告",
      time: "今晚 19:30",
      desc: "直播展示切开出蜜、现蒸试吃和礼盒拼单。"
    },
    comments: [
      "甜味自然，老人和小孩都容易接受。",
      "直播介绍很直观，看完就知道适不适合买回去送人。"
    ]
  },
  "farm-rice-wine": {
    mode: "farm",
    title: "古法米酒",
    eyebrow: "农产品展示",
    coverTag: "直播热推",
    coverSummary: "米香清甜，适合节庆礼赠和地方餐桌搭配。",
    summary: "以本地糯米和古法酒曲发酵，适合做短视频开坛展示、酿造过程图文和直播试饮解说。",
    compare: [
      { label: "香气", value: "米香柔和" },
      { label: "适合场景", value: "节庆礼赠、家庭聚餐" },
      { label: "推荐搭配", value: "甜点、蒸菜" }
    ],
    storyPoints: [
      "工艺亮点：可展示浸米、蒸饭、拌曲和封坛流程。",
      "传播亮点：适合拍“开坛闻香”镜头和长辈讲述传统手艺。",
      "互动玩法：用户可在页面留言想看的酿造环节。"
    ],
    drama: {
      title: "短剧看点",
      desc: "短剧以“家宴前的忙碌准备”为线索，把米酒自然带进团圆场景。"
    },
    live: {
      title: "直播预告",
      time: "明晚 20:00",
      desc: "直播主打开坛试饮、礼盒组合和节庆送礼建议。"
    },
    comments: [
      "酒香柔和，不冲，长辈很喜欢。",
      "礼盒搭配得体，适合当地方特产带走。"
    ]
  },
  "farm-kueh": {
    mode: "farm",
    title: "手作粿品",
    eyebrow: "农产品展示",
    coverTag: "伴手礼",
    coverSummary: "色泽温润，口味丰富，适合拍摄制作过程和游客试吃反馈。",
    summary: "结合本地米制点心传统，用手作过程和节日记忆去承接图文、短剧和直播广告内容。",
    compare: [
      { label: "口味", value: "甜咸都有" },
      { label: "适合场景", value: "试吃、伴手礼、节庆" },
      { label: "推荐内容", value: "包制过程、上蒸笼镜头" }
    ],
    storyPoints: [
      "图文亮点：适合展示包馅、捏形、蒸制和摆盘。",
      "短视频亮点：手部特写强，制作节奏适合短内容传播。",
      "互动玩法：支持用户评价最喜欢的口味和留言想尝试的款式。"
    ],
    drama: {
      title: "短剧看点",
      desc: "围绕“赶集日准备粿品”的家庭故事，强化烟火气和地方感。"
    },
    live: {
      title: "直播预告",
      time: "周末 16:00",
      desc: "直播展示现包现蒸、口味投票和礼盒搭配。"
    },
    comments: [
      "看制作过程很有吸引力，适合带孩子一起看。",
      "口味选择多，买来送人也有地方特色。"
    ]
  }
};

function buildGenericContent(id) {
  return {
    mode: "generic",
    title: decodeURIComponent(id || "本地特色点位"),
    eyebrow: "特色介绍",
    summary: "这里展示本地特色老店、打卡点或服务点的图文介绍，可继续接入真实图片、视频、位置坐标和用户晒图。",
    comments: [
      "内容清楚，第一次来更容易了解这个点位。",
      "如果后续接入真实图片和视频，会更有代入感。"
    ],
    photos: ["图1", "图2", "图3"]
  };
}

Page({
  data: {
    content: buildGenericContent("")
  },

  onLoad(options) {
    const id = options.id || "";
    const content = DETAIL_CONTENT[id] || buildGenericContent(id);
    this.setData({ content });
  },

  onNavigateTap() {
    wx.navigateTo({
      url: "/pages/map/map"
    });
  },

  onLikeTap() {
    wx.showToast({
      title: "已加入想去清单",
      icon: "none"
    });
  },

  onOpenLiveTap() {
    wx.showToast({
      title: "打开直播预告",
      icon: "none"
    });
  },

  onOpenDramaTap() {
    wx.showToast({
      title: "查看短剧片段",
      icon: "none"
    });
  }
});
