<!-- Rokid AIUI Studio Monochrome Green Waveguide Page -->
<template>
  <view class="hud-container">
    <text class="hud-line" for="{{lines}}">{{$item}}</text>
  </view>
</template>

<script>
export default {
  data: {
    lines: ["GlanceMate Ready", "请说：翻译菜单 / AA算账 / 路牌"]
  },
  async onVoiceQuery(utterance, ocrText) {
    const app = getApp();
    const res = await fetch(app.globalData.skillEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        utterance: utterance,
        ocr_text: ocrText || null,
        session_id: "rokid-glasses-live"
      })
    });
    const json = await res.json();
    if (json && json.hud && json.hud.lines) {
      this.lines = json.hud.lines;
    }
  }
};
</script>

<style>
.hud-container {
  flex-direction: column;
  padding: 12px;
}
.hud-line {
  color: #00ff88;
  font-size: 24px;
  lines: 1;
}
</style>
