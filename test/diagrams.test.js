import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completeDifferential, fhirToPlantUML } from '../src/diagrams/modelgram.js';
import { fhirToUml } from '../src/diagrams/uml.js';

const sd = {
  resourceType: 'StructureDefinition',
  name: 'EHDSPatient',
  title: 'Patient model',
  differential: {
    element: [
      { id: 'EHDSPatient', path: 'EHDSPatient' },
      { id: 'EHDSPatient.identifier', path: 'EHDSPatient.identifier', min: 1, max: '*', type: [{ code: 'Base' }] },
      { id: 'EHDSPatient.identifier.value', path: 'EHDSPatient.identifier.value', min: 1, max: '1', type: [{ code: 'string' }] },
      { id: 'EHDSPatient.name', path: 'EHDSPatient.name', min: 1, max: '*', type: [{ code: 'http://ehds.eu/fhir/models/StructureDefinition/EHDSHumanName' }] },
      { id: 'EHDSPatient.gp', path: 'EHDSPatient.gp', min: 0, max: '1', type: [{ code: 'Reference', targetProfile: ['http://x/EHDSHealthProfessional'] }] },
      { id: 'EHDSPatient.dateOfBirth', path: 'EHDSPatient.dateOfBirth', min: 0, max: '1', type: [{ code: 'dateTime' }] },
    ],
  },
};

test('modelgram: one class, indented tree with cardinalities', () => {
  const puml = fhirToPlantUML(sd);
  assert.match(puml, /class "\*\*EHDSPatient\*\*" as EHDSPatient \{/);
  assert.match(puml, /\n {2}\|_ identifier 1\.\.\*/);
  assert.match(puml, /\n {4}\|_ value 1\.\.1/);
});

test('uml: backbone elements become classes by composition; other models and references are associations, not attributes', () => {
  const puml = fhirToUml(sd);
  assert.match(puml, /class "Identifier" as c_EHDSPatient_identifier \{\n {2}value : string \[1\.\.1\]\n\}/);
  assert.match(puml, /c_EHDSPatient "1" \*-- "1\.\.\*" c_EHDSPatient_identifier : identifier/);
  assert.match(puml, /c_EHDSPatient --> "1\.\.\*" x_EHDSHumanName : name/);
  assert.match(puml, /c_EHDSPatient --> "0\.\.1" x_EHDSHealthProfessional : gp/);
  assert.match(puml, /dateOfBirth : dateTime \[0\.\.1\]/);
  assert.doesNotMatch(puml, /name : EHDSHumanName/);
});

// A differential that only lists what it changes: header.identifier without header, no cardinality.
const ehds = {
  resourceType: 'StructureDefinition',
  name: 'EHDSAllergy',
  kind: 'logical',
  baseDefinition: 'http://x/EHDSDataSet',
  differential: {
    element: [
      { id: 'EHDSAllergy', path: 'EHDSAllergy' },
      { id: 'EHDSAllergy.header.identifier', path: 'EHDSAllergy.header.identifier' },
      { id: 'EHDSAllergy.note', path: 'EHDSAllergy.note', min: 0, max: '1' },
      { id: 'EHDSAllergy.reaction.onset', path: 'EHDSAllergy.reaction.onset', min: 0, max: '1' },
    ],
  },
  snapshot: {
    element: [
      { id: 'EHDSAllergy', path: 'EHDSAllergy', min: 0, max: '*' },
      { id: 'EHDSAllergy.header', path: 'EHDSAllergy.header', min: 1, max: '1', base: { path: 'EHDSDataSet.header' } },
      { id: 'EHDSAllergy.header.subject', path: 'EHDSAllergy.header.subject', min: 1, max: '1', base: { path: 'EHDSDataSet.header.subject' } },
      { id: 'EHDSAllergy.header.identifier', path: 'EHDSAllergy.header.identifier', min: 0, max: '*', base: { path: 'EHDSDataSet.header.identifier' } },
      { id: 'EHDSAllergy.note', path: 'EHDSAllergy.note', min: 0, max: '1' },
      { id: 'EHDSAllergy.reaction', path: 'EHDSAllergy.reaction', min: 0, max: '*' },
      { id: 'EHDSAllergy.reaction.onset', path: 'EHDSAllergy.reaction.onset', min: 0, max: '1' },
    ],
  },
};

test('modelgram: parents and cardinalities missing from the differential come from the snapshot', () => {
  const puml = fhirToPlantUML(ehds);
  assert.match(puml, /\n {2}\|_ \/\/header\/\/ 1\.\.1 {2}\n {4}\|_ identifier 0\.\.\* {2}\n {2}\|_ note 0\.\.1/);
  assert.match(puml, /\n {2}\|_ \/\/reaction\/\/ 0\.\.\* {2}\n {4}\|_ onset 0\.\.1/);
  assert.doesNotMatch(puml, /subject/); // not in the differential
  assert.equal(completeDifferential({ differential: ehds.differential }).length, 4); // no snapshot: as is
});
