import gzip, importlib.util, json, pathlib, unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('collector',ROOT/'scripts/collect-keywords.py'); collector=importlib.util.module_from_spec(spec);spec.loader.exec_module(collector)
class InventoryTests(unittest.TestCase):
 def test_inventory_integrity(self):
  summary=json.loads((ROOT/'data/keywords/summary.json').read_text()); regions={r['slug'] for r in collector.regions()};seen=set();count=0
  with gzip.open(ROOT/'data/keywords/inventory.jsonl.gz','rt') as source:
   for line in source:
    row=json.loads(line); normalized=collector.key(row['term']);self.assertNotIn(normalized,seen);seen.add(normalized)
    if row['origin']=='generated': self.assertIn(row['region'],regions)
    else:
     self.assertTrue(all(s in regions for s in row['regions']))
     if row['state']=='linked': self.assertTrue(row['regions'])
    count+=1
  self.assertEqual(count,summary['stored']);self.assertEqual(summary['generated'],len(regions)*len(collector.THEMES))
 def test_name_normalization_and_ids(self):
  self.assertEqual(collector.ident('산정 호수'),collector.ident('산정호수'))
  self.assertEqual(collector.category('영덕해맞이공원 자전거 종주'),'자전거길')
  self.assertEqual(collector.category('설악산'),'산행')
 def test_review_intent_separates_customer_queries_from_general_trends(self):
  cases={'자동차 탁송 비용 조회':'service-intent','차량 탁송 비용 조회':'service-intent','대리운전 비용 조회':'service-intent','강원랜드대리운전':'service-intent','설악산탁송':'service-intent','장거리 대리':'service-intent','탁송비용조회':'service-intent','탁송기사모집':'unclassified','대리점':'unclassified','낙산해변':'destination-intent','강화골프장':'destination-intent','인천송도수출단지':'destination-intent','골프장':'activity-research','놀이공원':'activity-research','축제·골프장':'activity-research','백두대간 자전거 종주방법':'activity-research','문화관광축제':'activity-research','ai 데이터센터':'unclassified','al-nassr vs al kholood':'unclassified'}
  for term,kind in cases.items():
   self.assertEqual(collector.review_intent(term),kind,term)
 def test_review_priority_never_changes_publication_state(self):
  rows=[{'term':'차량탁송비용','state':'review','regions':[]},{'term':'낙산해변','state':'review','regions':[]},{'term':'ai','state':'review','regions':[]},{'term':'골프장','state':'review','regions':[]},{'term':'설악산','state':'linked','regions':['area-1'],'reviewPriority':1},{'term':'탁송','state':'archived','regions':[],'reviewIntent':'service-intent'}]
  before=[(r['state'],list(r['regions'])) for r in rows]
  self.assertEqual(collector.classify_review(rows),{k:1 for k in collector.REVIEW_PRIORITIES})
  self.assertEqual([(r['state'],r['regions']) for r in rows],before)
  self.assertEqual([r['reviewPriority'] for r in rows[:4]],[1,2,4,3])
  self.assertNotIn('reviewPriority',rows[4]);self.assertNotIn('reviewIntent',rows[5])
 def test_persisted_review_metadata(self):
  summary=json.loads((ROOT/'data/keywords/summary.json').read_text())
  if 'reviewQueue' not in summary: return # Existing catalog predates the first classified collection.
  items=json.loads((ROOT/'data/keywords/catalog.json').read_text())['items']
  counts={k:0 for k in collector.REVIEW_PRIORITIES}
  for row in items:
   if row['state']=='review':
    kind=collector.review_intent(row['term']);counts[kind]+=1
    self.assertEqual(row['reviewIntent'],kind)
    self.assertEqual(row['reviewPriority'],collector.REVIEW_PRIORITIES[kind])
   else:
    self.assertNotIn('reviewIntent',row);self.assertNotIn('reviewPriority',row)
  self.assertEqual(counts,summary['reviewQueue'])
  self.assertEqual([r['term'] for r in summary['editorialQueryReview']],list(collector.EDITORIAL_QUERY_REVIEW))
  self.assertTrue(all(r['reviewIntent']=='service-intent' and r['reviewPriority']==1 for r in summary['editorialQueryReview']))
  self.assertEqual(sum(counts.values()),summary['review'])
 def test_source_state_is_honest(self):
  summary=json.loads((ROOT/'data/keywords/summary.json').read_text())
  self.assertEqual(summary['naverDirect'],'not-connected');self.assertEqual(summary['snsDirect'],'not-connected')
  self.assertEqual(summary['searchExposure'],'not-measured')
  self.assertEqual(summary['collected'],summary['seedKeywords']+summary['feedKeywords'])
if __name__=='__main__': unittest.main()
