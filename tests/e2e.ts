import { PrismaClient } from '@prisma/client';
import { HttpEngine } from '../src/main/core/HttpEngine';

const db = new PrismaClient();

async function runE2E() {
  console.log('Starting E2E Test...');
  try {
    // 1. Create Project
    const project = await db.project.create({
      data: {
        name: 'E2E Dummy Test',
        description: 'Automated test project'
      }
    });

    // 2. Create Scope
    await db.scope.create({
      data: {
        projectId: project.id,
        rules: {
          create: [
            { type: 'IN_SCOPE', pattern: 'localhost' }
          ]
        }
      }
    });

    // 3. Create Target
    const target = await db.target.create({
      data: {
        projectId: project.id,
        url: 'http://localhost:9999',
        hostname: 'localhost',
        protocol: 'http:',
        port: 9999
      }
    });

    console.log('Project and Target initialized. Starting scan...');
    
    // 4. Run Scan
    const engine = new HttpEngine(project.id, [{ type: 'IN_SCOPE', pattern: 'localhost' }]);
    const result = await engine.scanTarget(target.url);
    
    // 4b. Save Findings
    const scan = await db.scan.create({ data: { targetId: target.id, status: 'COMPLETED' } });
    for (const finding of result.findings) {
      await db.finding.create({
        data: {
          scanId: scan.id,
          title: finding.title,
          severity: finding.severity,
          description: finding.description,
          evidence: finding.evidence
        }
      });
    }

    // 4c. Save Technologies
    for (const tech of result.technologies) {
      await db.technology.create({
        data: { targetId: target.id, name: tech.name, confidence: tech.confidence, evidence: tech.evidence }
      });
    }

    // 4d. Save Endpoints
    for (const ep of result.endpoints) {
      await db.endpoint.create({
        data: { targetId: target.id, url: ep.url, method: ep.method, source: ep.source }
      });
    }

    console.log('Scan completed.');

    // 5. Verify Results
    const scans = await db.scan.findMany({ where: { targetId: target.id } });
    const endpoints = await db.endpoint.findMany({ where: { targetId: target.id } });
    const tech = await db.technology.findMany({ where: { targetId: target.id } });
    const findings = await db.finding.findMany({ where: { scanId: scans[0].id } });

    console.log('\n--- E2E TEST RESULTS ---');
    console.log(`Endpoints Discovered: ${endpoints.length}`);
    endpoints.forEach(e => console.log(`  - ${e.method} ${e.url}`));
    
    console.log(`\nTechnologies Discovered: ${tech.length}`);
    tech.forEach(t => console.log(`  - ${t.name} (Confidence: ${t.confidence})`));
    
    console.log(`\nFindings Identified: ${findings.length}`);
    findings.forEach(f => console.log(`  - [${f.severity}] ${f.title}`));
    
    console.log('\nTest Successful!');

  } catch (e) {
    console.error('E2E Test Failed:', e);
  } finally {
    await db.$disconnect();
  }
}

runE2E();
