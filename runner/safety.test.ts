import {test,expect} from 'bun:test';
import {allowMutation,validateSavedState} from './safety';
test('VPS defaults reject state changes, including requests without browser origin',()=>{
 expect(allowMutation('POST',true,'https://app.example','https://app.example')).toBe(false);
 expect(allowMutation('POST',false,null,'https://app.example')).toBe(false);
 expect(allowMutation('POST',false,'https://evil.example','https://app.example')).toBe(false);
 expect(allowMutation('GET',true,null,'https://app.example')).toBe(true);
});
test('corrupted ledger cannot silently become a new account',()=>{
 expect(()=>validateSavedState(null)).toThrow();expect(()=>validateSavedState({})).toThrow();
 expect(()=>validateSavedState({operations:[],strategies:[],limits:{}})).not.toThrow();
});
