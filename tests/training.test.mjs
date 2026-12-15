import test from 'node:test';
import assert from 'node:assert/strict';
import {training} from '../lib/training.mjs';

test('recovered modules have distinct steps and valid feedback',()=>{
  assert.equal(new Set(training.protocol.flatMap(p=>p.items)).size,20);
  assert.equal(training.objections.length,4);
  assert.equal(training.scripts.length,3);
  assert.equal(training.quiz.length,4);
  for(const q of training.quiz) assert.ok(q.a[q.correct] && q.explain);
  assert.doesNotMatch(JSON.stringify(training),/\d{3}-\d{3}-\d{4}|@|https:/);
});
