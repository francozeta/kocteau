import assert from "node:assert/strict";
import test from "node:test";
import { generateStarterSourceSql } from "./starter-source-sql";
import type { AppleMusicPlaylistImportResult } from "./types";
import type { AppleMusicDeezerMatch } from "./deezer-match";

const artwork = {url:null,templateUrl:null,width:null,height:null,bgColor:null,textColor1:null,textColor2:null};
const track = { title:"Fixture",artist:"Fixture artist",album:null,durationMs:120000,appleMusicUrl:null,appleMusicId:"fixture-track",artistAppleMusicId:null,albumAppleMusicId:null,position:1,artwork };
const input: AppleMusicPlaylistImportResult = {
  importedAt:"2026-12-28T00:00:00Z", source:{provider:"apple_music",url:"https://example.invalid",storefront:"pe",playlistId:"fixture-source",strategy:"public-html",requiresAppleMusicDeveloperToken:false},
  playlist:{title:"Fixture",curator:null,appleMusicId:"fixture-source",appleMusicUrl:"https://example.invalid",storefront:"pe",trackCount:1,durationText:null,artwork,isPublic:true}, tracks:[track],
  kocteau:{playlist:{source:"apple_music",provider_id:"fixture-source",title:"Fixture",curator:null,external_url:"https://example.invalid",track_count:1,artwork_url:null},entities:[]}, warnings:[],
};
const match: AppleMusicDeezerMatch = {track,match:{provider:"deezer",type:"track",provider_id:"919191010",title:track.title,artist_name:track.artist,artist_id:"1",artist_fan_count:null,cover_url:null,deezer_url:null,rank:null},score:1,titleScore:1,artistScore:1,releaseDate:"2001-01-01",eraSlug:"2000s",rejectedCandidates:[],error:null};

test("source import only projects track-specific release-era context and preserves historical defaults",()=>{
  const sql=generateStarterSourceSql({importResult:input,matches:[match],collectionSlug:"starter-picks",minMatchScore:.78});
  assert.doesNotMatch(sql,/default_tag_slugs|electronic|nocturnal|deep-cuts/);
  assert.match(sql,/preference\.slug = incoming\.matched_era_slug\s+AND preference\.kind = 'era'/);
  assert.match(sql,/INSERT INTO public\.starter_source_items/);
  assert.match(sql,/ON CONFLICT \(starter_track_id, tag_id\)/);
  assert.match(sql,/coalesce\(public\.editorial_collection_items\.note, EXCLUDED\.note\)/);
});
