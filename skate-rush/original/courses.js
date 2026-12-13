import { TRACKS as PREVIOUS_TRACKS, roadTangentX } from '../js/rules.js?v=dbfe8211';

const styles = {
  'bay-hills': ['🏙️','cityhill'], 'palm-coast': ['🌴','cityhill'],
  'sunset-canyon': ['🏜️','canyon'], 'neon-downtown': ['🌃','neon'],
  'alpine-pass': ['🏔️','alpine'], sakura: ['🌸','garden'],
  aurora: ['✨','alpine'], cape: ['🌊','cityhill'],
};

export function expandedCourses(originals) {
  return PREVIOUS_TRACKS.map(portal => {
    const [icon, variant] = styles[portal.id];
    const sample = originals.find(t => t.id === variant)?.theme || originals[0].theme;
    return {
      id: portal.id, name: portal.name, shortName: portal.name, icon,
      width: portal.id === 'cape' ? 26 : 24, variant, portal, subtitle: portal.subtitle,
      length: portal.length, slopeBase: portal.slope, difficulty: 1 + portal.index * .15,
      trafficCount: Math.min(42, portal.trafficCount),
      destructibleClusters: Math.min(46, portal.coinClusterCount),
      rampCount: portal.rampCount, boostCount: portal.turboPadCount,
      rewardBase: portal.rewardCoins, parTime: portal.parTime,
      theme: {
        ...sample, skyTop: portal.skyTop, skyMid: portal.skyMid, skyHorizon: portal.skyHorizon,
        fogColor: portal.fogColor, sunColor: portal.sunColor, hemiSky: portal.ambientColor,
        hemiGround: portal.groundColor, grassA: portal.groundColor, grassB: portal.groundAltColor,
        rockColor: portal.mountainColor, snowColor: portal.mountainSnow, roadColor: portal.asphaltTint,
        accent: portal.accentHex, night: portal.isNight,
      },
    };
  });
}

// Preserve the earlier course's horizontal shape within the original arc-length engine.
export function portalYaw(course, s) {
  return Math.atan(roadTangentX(s, course.portal.index)) * (course.id === 'sakura' ? 3.6 : course.id === 'palm-coast' ? 3.4 : 2.8);
}
