from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

_bearer = HTTPBearer(auto_error=False)


def current_user_id(
    request: Request, credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]
) -> int:
    """Checks the token the backend issued. Every employee sees only their own notifications."""
    if credentials is None:
        raise HTTPException(status_code=401, detail="Нужен токен", headers={"WWW-Authenticate": "Bearer"})
    config = request.app.state.config
    try:
        claims = jwt.decode(
            credentials.credentials,
            config.jwt_secret,
            algorithms=["HS256"],
            issuer=config.jwt_issuer,
            options={"require": ["sub", "exp"]},
        )
        return int(claims["sub"])
    except (jwt.PyJWTError, ValueError) as e:
        raise HTTPException(
            status_code=401, detail="Токен недействителен", headers={"WWW-Authenticate": "Bearer"}
        ) from e


UserId = Annotated[int, Depends(current_user_id)]
