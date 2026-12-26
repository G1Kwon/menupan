# LSP vs grep — 비교용 짝 프롬프트

같은 작업을 두 경로로 강제 실행해 토큰·정확도를 비교한다.

---

## 도구 제약절 (각 프롬프트 머리에 붙임)

**LSP arm 강제**
```
[도구 제약] LSP 도구만 사용. Grep/Glob/Read/Bash 금지.
답 끝에 사용한 LSP operation과 반환 줄 수를 보고.
```

**grep arm 강제**
```
[도구 제약] Grep/Glob/Read만 사용. LSP 도구 금지.
답 끝에 실행한 grep 명령과 반환 줄 수를 보고.
```
## Q2 — 워크스페이스 심볼 검색
- **LSP**: `[LSP제약] 워크스페이스에서 watchMenuFile 심볼을 찾아 정의 위치를 알려줘.`
- **grep**: `[grep제약] 워크스페이스에서 watchMenuFile의 정의 위치를 찾아줘.`



---


## 도구 제약절 (각 프롬프트 머리에 붙임)

**LSP arm 강제**
```
[도구 제약] LSP 도구만 사용. Grep/Glob/Read/Bash 금지.
답 끝에 사용한 LSP operation과 반환 줄 수를 보고.
```

**grep arm 강제**
```
[도구 제약] Grep/Glob/Read만 사용. LSP 도구 금지.
답 끝에 실행한 grep 명령과 반환 줄 수를 보고.
```


## Q2 — 워크스페이스 심볼 검색
- **LSP**: `[LSP제약] 워크스페이스에서 watchMenuFile 심볼을 찾아 정의 위치를 알려줘.`
- **grep**: `[grep제약] 워크스페이스에서 watchMenuFile의 정의 위치를 찾아줘.`

---
