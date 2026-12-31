// KEEP & RAMPART - one object shape per kind of unit.
//
// A unit is made with a few dozen fields and picks up a hundred more as it plays (a jam, a
// stair, a chase, its morale...), each unit in its own order: two hundred attackers ended up
// as over a hundred and sixty different object shapes, and every read of a unit in the crowd
// loops (neighbours, targets, spacing) was then a slow lookup. Declaring all of them, unset,
// when the unit is made gives every unit of a kind the same shape. A field declared here and
// never set reads undefined, exactly as one never added, so nothing plays differently.
//
// A field missing from these lists still works (it is only slower to read); one the game
// starts using is learned from the units as they are removed, for those made afterwards.

function unitShape(fields) {
  const known = new Set(fields);
  return {
    /** Declares every field the unit will use, in one fixed order (call once, when it is made). */
    shape(u) {
      for (let i = 0; i < fields.length; i++) {
        const k = fields[i];
        if (u[k] === undefined) u[k] = undefined;
      }
      return u;
    },
    /** A unit leaving play: remember any field it used that isn't declared yet. */
    learn(u) {
      for (const k in u) {
        if (!known.has(k)) { known.add(k); fields.push(k); }
      }
    },
  };
}

const INVADERS = unitShape([
  '_x0', '_y0', '_held', '_heldT', '_hdx', '_hdy', '_prog', '_pace', '_paceX', '_paceY', '_legs', '_leanX', '_leanY', '_side', '_sideT',
  '_inCrowd', '_onLine', '_giveUpId', '_giveUpT', '_turnT', '_outUntil', '_waitFor', '_past', '_cameBy', '_squeezeT', '_netT', '_netX', '_netY', '_wedged', '_waitT',
  'hackWait', '_room', '_roomT', '_roomX', '_roomY', '_wantX', '_wantY', '_wedgeX',
  '_wedgeY', '_wedgeT', '_wedgeAt', '_steerVx', '_steerVy', '_steerAt', '_animX',
  '_animY', '_animV', 'animState',
  '_meleeTargetId', 'hackWaitT', 'dbg', 'aimPref', '_retargetT',
  '_shotTargetId', '_holdWalk', '_navTx', '_navTy', '_navT', '_navPath',
  '_hackSeg', '_faceAt', 'queueWait',
  'carrying', 'carrySeat', '_carryLagT', 'ascentId', '_ascentAt', '_ascentSeg', 'stuckT', 'insideTower',
  'bridgeOf', 'crossX', 'crossY', 'crossToX', 'crossToY', 'crossDur', 'rise', 'fromStair',
  'waitClimb', '_queueWalk', 'stairAssaultId', 'descending', 'viaStair', 'mouthDone',
  'rampartClearCd', '_meleeLockUntil',
  '_hitBy', '_hitT', '_chaseFails',
  '_chaseSpot', '_chaseBest', '_chaseT', '_chaseTick', '_fall', '_chaseCd',
  '_keepPost', '_postBlockT', '_postBest', '_rerouteCd',
  'viaBreach', '_navVer', '_navGoal', '_navTime', '_navProgT', '_navBestWpD',
  'frenzyT', 'fleeT', 'panicCd', 'dazeT', 'burnT', 'stupidT', 'chantT', '_px', '_py', '_runDist',
  'frenzyRate', 'frenzySpeed', '_mobShown', 'boneT', 'risingT', 'reassembled', 'risen', 'climbs', 'rite', 'hurled',
  'routing', '_stairUpStall',
  'rampartRaidUntil', '_keepStairId',
  'air', 'landT', '_flyAt', '_landed', 'land', 'ward', 'blessT',
  'kegSet', '_fleeFrom', 'grudges', '_blows', '_atGun', 'body', '_offX', '_offY',
  '_bitAt', '_bitten',
  'scale', '_noScale', '_run', '_ring', '_puffAt', 'poisonT', 'poisonAcc', 'poisonDps', 'poisonBy',
  'woken', 'dig', '_noDig', 'gripT', 'crew', 'site', '_drive', '_driveAt', 'block', '_fetch', '_back', 'lane', '_side', '_works', '_rite', '_riteOver', 'soul', '_bears', '_lookAt',
  'rises', 'downT', 'seed', 'seeds', '_bed', 'growT', 'rootX', 'rootY', 'still', 'pack', 'trail',
]);

// ('garrison' first: the garrison's units are made with it, the others get it here)
const DEFENDERS = unitShape([
  '_x0', '_y0', '_held', '_heldT', '_hdx', '_hdy', '_prog', '_pace', '_paceX', '_paceY', '_legs', '_side', '_sideT', '_wedged', '_place',
  '_squeezeT', '_steerAt', '_netT', '_netX', '_netY', '_shoveV', '_shoveT', '_shoveX', '_shoveY', '_yieldT', '_workT', '_workId', '_foughtT', '_front', '_leftKey', '_leftT', '_guard', '_waitFor', '_past', '_shotBy', '_shotT', '_slipSide', '_slipT',
  'garrison', 'routeT', 'stuckT', '_animX', '_animY', '_animV', 'animState', '_combatTargetPt',
  '_faceAt', 'repairRoute', 'repairWalk', '_hitBy', '_hitT', '_hitFrom', 'activeRepairId',
  'poisonT', 'poisonAcc', 'poisonDps', 'rage', 'frenzyT', 'frenzyRate', 'chantT',
  'lifeT', 'risen', 'whole', 'boneT', 'risingT', 'ward', 'blessT', '_runDist', '_stillT', '_px', '_py', '_blows',
  'repairSegId', 'repairNavVer', 'chillT', 'chillMul', '_repairKeepId', '_drive', '_driveAt', 'speedMul', 'repairMul',
  'scale', 'air', 'face', 'home', '_lookT', '_flyAt', '_puffAt', 'speed', 'poisonBy', 'rings', 'ringT', 'ringAt', 'might', 'gate',
]);

export const shapeInvader = INVADERS.shape;
export const learnInvaderFields = INVADERS.learn;
export const shapeDefender = DEFENDERS.shape;
export const learnDefenderFields = DEFENDERS.learn;
