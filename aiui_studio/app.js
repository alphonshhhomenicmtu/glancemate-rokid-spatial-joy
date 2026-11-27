// Rokid AIUI Studio Entry (WinterCG Fetch Compatible)
const SKILL_ENDPOINT = "https://your-deployed-host.example.com/api/aiui/skill";

App({
  onLaunch() {
    console.log("GlanceMate AIUI Agent launched");
  },
  globalData: {
    skillEndpoint: SKILL_ENDPOINT
  }
});
