import { ask, mappingQuery, actionQuery } from './src/journey-model.ts'
const mapping = await ask(mappingQuery)
const action = await ask(actionQuery(23, 23))
console.log(JSON.stringify({ mapping, action }, null, 2))
