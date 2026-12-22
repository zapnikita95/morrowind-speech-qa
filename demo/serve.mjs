import {createPlanner} from '../src/planner.mjs';
import {createPlanServer} from '../src/plan-server.mjs';
import {registry} from './fixtures.mjs';
const port=Number(process.env.PORT??8000);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('INVALID_PORT');
const server=createPlanServer(createPlanner(registry));
server.listen(port,'127.0.0.1',()=>console.log(`Planning-only API on http://127.0.0.1:${port}/health`));
