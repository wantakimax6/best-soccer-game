// 4-team SENJA CUP tournament bracket: Semi-Finals -> Final with escalating AI tiers.

import { TEAMS } from './config.js';

export function createTournament(rng) {
  const cup = {
    round: 'SEMI', // 'SEMI' | 'FINAL' | 'CHAMPION' | 'ELIMINATED'
    semi1: {
      home: TEAMS.SENJA,
      away: TEAMS.RIVAL,
      homeScore: null,
      awayScore: null,
      stats: null,
      done: false,
    },
    semi2: {
      home: TEAMS.BATAVIA,
      away: TEAMS.KOTA,
      homeScore: null,
      awayScore: null,
      winner: null,
      done: false,
    },
    final: {
      home: TEAMS.SENJA,
      away: TEAMS.KOTA,
      homeScore: null,
      awayScore: null,
      stats: null,
      done: false,
    },
    cupsWon: 0,
  };

  function resolveOtherSemiFinal() {
    if (cup.semi2.done) return;
    // Kota (Tier 3) is favored, Batavia can upset ~30% of the time
    const kotaWins = rng.next() < 0.72;
    cup.semi2.homeScore = kotaWins ? rng.int(1, 2) : rng.int(2, 3);
    cup.semi2.awayScore = kotaWins ? cup.semi2.homeScore + rng.int(1, 2) : cup.semi2.homeScore - 1;
    cup.semi2.winner = kotaWins ? TEAMS.KOTA : TEAMS.BATAVIA;
    cup.semi2.done = true;
    cup.final.away = cup.semi2.winner;
  }

  function recordMatchResult(homeScore, awayScore, stats) {
    if (cup.round === 'SEMI') {
      cup.semi1.homeScore = homeScore;
      cup.semi1.awayScore = awayScore;
      cup.semi1.stats = stats;
      cup.semi1.done = true;
      resolveOtherSemiFinal();

      if (homeScore >= awayScore) {
        cup.final.home = TEAMS.SENJA;
        cup.round = 'FINAL';
      } else {
        cup.round = 'ELIMINATED';
      }
      return cup.round;
    }

    if (cup.round === 'FINAL') {
      cup.final.homeScore = homeScore;
      cup.final.awayScore = awayScore;
      cup.final.stats = stats;
      cup.final.done = true;
      if (homeScore >= awayScore) {
        cup.round = 'CHAMPION';
        cup.cupsWon += 1;
      } else {
        cup.round = 'ELIMINATED';
      }
      return cup.round;
    }
    return cup.round;
  }

  function currentOpponent() {
    if (cup.round === 'FINAL') return cup.final.away;
    return cup.semi1.away;
  }

  function isFinalMatch() {
    return cup.round === 'FINAL';
  }

  return {
    state: cup,
    recordMatchResult,
    resolveOtherSemiFinal,
    currentOpponent,
    isFinalMatch,
  };
}
