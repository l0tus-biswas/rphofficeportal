// Adds extra rows to the throwaway e2e DB so every UI state can be screenshotted:
// APA applications in each pipeline status (incl. rejected), 40 production submissions, a pending income-paid entry.
//   MONGODB_URI=mongodb://localhost:27018/rph_e2e_ui node e2e/seed-states.js
const mongoose = require('../backend/node_modules/mongoose');
const uri = process.env.MONGODB_URI;
if (!/localhost:27018/.test(uri || '')) { console.error('Refusing: MONGODB_URI must point at the local e2e Mongo (27018)'); process.exit(1); }
(async () => {
  const conn = await mongoose.createConnection(uri).asPromise(); const db = conn.db; const oid = mongoose.Types.ObjectId;
  const users = await db.collection('users').find({ role: { $in: ['agent', 'admin'] } }).toArray();
  const agent = users.find(u => u.email === 'lotushotmail111@gmail.com'); const carrier = await db.collection('carriers').findOne({});
  const answer = { answer: false, explanation: '' };
  const statuses = ['pending_signature', 'pending_payment', 'pending_review', 'completed', 'active', 'active', 'rejected', 'pending_resignature'];
  const names = [['Ava', 'Martinez'], ['Noah', 'Chen'], ['Mia', 'Okafor'], ['Liam', 'Novak'], ['Zoe', 'Brennan'], ['Ethan', 'Park'], ['Ivy', 'Delgado'], ['Owen', 'Sato']];
  await db.collection('apaapplications').deleteMany({ 'personalInfo.email': /@seed-states\.test$/ });
  await db.collection('apaapplications').insertMany(statuses.map((status, i) => ({
    userId: users[i % users.length]._id, user: users[i % users.length]._id, status,
    personalInfo: { legalFirstName: names[i][0], legalLastName: names[i][1], agencyLegalName: 'N/A', gender: 'F', dateOfBirth: new Date('1990-01-01'), ssn: '123-45-6789',
      mobilePhone: '555000' + (1000 + i), email: `${names[i][0].toLowerCase()}@seed-states.test`, homeAddress: { street: '1 Main St', city: 'Phoenix', state: 'AZ', zipCode: '85001' }, previouslyContracted: false },
    recruitingInfo: { recruiterFullName: i % 2 ? 'Lotus Test' : 'E2E Admin', recruiterContact: 'r@example.com', referralCode: 'AGT1' },
    complianceQuestions: { previouslyContractedOther: answer, felonyConviction: answer, misdemeanorFraud: answer, civilAction: answer, licenseDenied: answer, bondIssues: answer },
    financialBackground: { unsatisfiedJudgments: false, unsatisfiedLiens: false, bankruptcy: { filed: false, chapter: null, status: null } },
    licensingStatus: { currentlyLicensed: false, licenseTypes: [], statesLicensed: [] },
    docusign: { status: status === 'pending_signature' ? 'sent' : 'completed' }, rejectionReason: status === 'rejected' ? 'Background section incomplete — please resubmit with the missing license details.' : undefined,
    editRequest: { status: 'none' }, editHistory: [], versions: [], currentVersion: 1, submittedAt: new Date(Date.now() - i * 86400000 * 3), createdAt: new Date(), updatedAt: new Date(), deletedAt: null })));
  const prods = ['Final Expense', 'Term Life', 'Medicare Supplement', 'Annuity']; const st = ['Submitted', 'Pending', 'In Force', 'In Force', 'Lapsed', 'Cancelled'];
  await db.collection('productionsubmissions').deleteMany({ clientName: /^Seed Client/ });
  await db.collection('productionsubmissions').insertMany(Array.from({ length: 40 }, (_, i) => ({
    agent: (i % 5 === 0 ? users.find(u => u.role === 'admin') : agent)._id, submissionDate: new Date(Date.now() - i * 86400000), clientName: `Seed Client ${String(i + 1).padStart(2, '0')}`,
    numberOfMembers: 1 + (i % 3), productSold: prods[i % 4], productCategory: 'Life Insurance', carrier: carrier._id, premiumAmount: 50 + i * 17.5, status: st[i % 6], priority: ['Low', 'Medium', 'High', null][i % 4],
    notes: i % 3 ? '' : 'Called to confirm effective date', isTrainingPeriod: i % 9 === 0, customFields: {}, createdAt: new Date(), updatedAt: new Date(), deletedAt: null })));
  console.log('seeded states'); await conn.close();
})().catch(e => { console.error(e); process.exit(1); });
