// Rokid AIUI Studio Entry (WinterCG Fetch Compatible)
const SKILL_ENDPOINT = "https://glancemate-skill-noagb3tzza-uc.a.run.app/api/aiui/skill";

App({
  onLaunch() {
    console.log("GlanceMate AIUI Agent launched");
  },
  globalData: {
    skillEndpoint: SKILL_ENDPOINT
  }
});
